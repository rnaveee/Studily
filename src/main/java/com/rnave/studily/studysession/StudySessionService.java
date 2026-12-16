package com.rnave.studily.studysession;

import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.ConflictException;
import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.progress.Chest;
import com.rnave.studily.progress.ChestService;
import com.rnave.studily.progress.ProgressDeltaBuilder;
import com.rnave.studily.progress.ProgressRateLimiter;
import com.rnave.studily.progress.ProgressService;
import com.rnave.studily.progress.StreakRestoreService;
import com.rnave.studily.progress.UserProgress;
import com.rnave.studily.progress.XpSource;
import com.rnave.studily.studyroom.GroupBoost;
import com.rnave.studily.studyroom.StudyRoom;
import com.rnave.studily.studyroom.StudyRoomActivity;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.BrokenStreakDto;
import com.rnave.studily.studysession.StudySessionDtos.StreakDayDto;
import com.rnave.studily.studysession.StudySessionDtos.StreakWeekDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionBlockDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionRecap;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionSummaryDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionTaskDto;
import com.rnave.studily.user.User;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class StudySessionService {

    static final int POMODORO_BLOCK_MINUTES = 25;
    static final int POMODORO_BREAK_MINUTES = 5;
    static final int POMODORO_DEFAULT_BLOCKS = 5;
    static final int MAX_POMODORO_BLOCKS = 48;
    static final int TIMER_BLOCK_MINUTES = 30;
    static final int TIMER_DEFAULT_MINUTES = 120;
    static final int MAX_TIMER_MINUTES = 1440;
    static final int MAX_TASKS = 10;
    static final int MAX_TASK_LENGTH = 200;
    static final Duration CHECKIN_EARLY = Duration.ofSeconds(60);
    static final Duration CHECKIN_LATE = Duration.ofMinutes(10);
    static final Duration CHECKIN_LATE_FOCUSED = Duration.ofMinutes(3);
    static final Duration FOCUS_STALE = Duration.ofSeconds(75);
    static final Duration REPLAY_WINDOW = Duration.ofMinutes(2);
    static final Duration PAUSE_LIMIT = Duration.ofMinutes(30);
    static final Duration USER_PAUSE_LIMIT = Duration.ofMinutes(30);
    static final int PARTIAL_MIN_MINUTES = 10;
    static final int QUALIFY_MINUTES = 15;
    static final int FULL_RATE_MINUTES = 240;
    static final int HALF_RATE_MINUTES = 360;
    static final BigDecimal HALF = new BigDecimal("0.5");
    static final int COMPLETE_BONUS = 40;
    static final int BONUS_MIN_PLANNED_MINUTES = 50;
    static final int CHEST_SESSIONS_PER_DAY = 3;
    static final int TASK_XP = 5;
    static final int TASK_XP_POSITIONS = 5;
    static final int MAX_PAID_TASKS_PER_DAY = 10;
    static final Duration TASK_XP_DELAY = Duration.ofMinutes(5);
    static final int MAX_PAGE_SIZE = 50;
    static final String[] DAY_LABELS = {"Su", "M", "Tu", "W", "Th", "F", "Sa"};
    public static final Set<StudySessionStatus> OPEN = Collections.unmodifiableSet(
            EnumSet.of(StudySessionStatus.ACTIVE, StudySessionStatus.PAUSED));

    private final StudySessionRepository sessionRepository;
    private final StudySessionBlockRepository blockRepository;
    private final StudySessionTaskRepository taskRepository;
    private final ProgressService progressService;
    private final ChestService chestService;
    private final StreakRestoreService streakRestoreService;
    private final ProgressRateLimiter rateLimiter;
    private final StudyRoomActivity roomActivity;
    private final CurrentUser currentUser;
    private final Clock clock;

    public StudySessionService(StudySessionRepository sessionRepository,
                               StudySessionBlockRepository blockRepository,
                               StudySessionTaskRepository taskRepository,
                               ProgressService progressService, ChestService chestService,
                               StreakRestoreService streakRestoreService,
                               ProgressRateLimiter rateLimiter, StudyRoomActivity roomActivity,
                               CurrentUser currentUser, Clock clock) {
        this.sessionRepository = sessionRepository;
        this.blockRepository = blockRepository;
        this.taskRepository = taskRepository;
        this.progressService = progressService;
        this.chestService = chestService;
        this.streakRestoreService = streakRestoreService;
        this.rateLimiter = rateLimiter;
        this.roomActivity = roomActivity;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    record Plan(StudySessionMode mode, int blocks, int blockMinutes, int breakMinutes) {
        int plannedMinutes() {
            return blocks * blockMinutes;
        }
    }

    public record SweepTarget(Long userId, Long id) {
    }

    @Transactional
    public StudySessionDto start(StartSessionRequest req) {
        return startIn(null, req);
    }

    public int plannedBlocks(StartSessionRequest req) {
        return plan(req).blocks();
    }

    @Transactional(readOnly = true)
    public void requireNoneOpen(Long userId) {
        if (sessionRepository.findFirstByUserIdAndStatusIn(userId, OPEN).isPresent()) {
            throw new ConflictException("You already have a study session running");
        }
    }

    @Transactional
    public StudySessionDto startIn(StudyRoom room, StartSessionRequest req) {
        User user = currentUser.entity();
        Plan plan = plan(req);
        List<String> tasks = cleanTasks(req.tasks());
        UserProgress progress = progressService.ensure(user.getId());
        requireNoneOpen(user.getId());
        ZoneId zone = progressService.progressZone(progress, user);
        Instant now = clock.instant();

        StudySession session = new StudySession();
        session.setUser(user);
        session.setRoom(room);
        session.setMode(plan.mode());
        session.setPlannedBlocks(plan.blocks());
        session.setBlockMinutes(plan.blockMinutes());
        session.setBreakMinutes(plan.breakMinutes());
        session.setPlannedMinutes(plan.plannedMinutes());
        session.setStatus(StudySessionStatus.ACTIVE);
        session.setStartedAt(now);
        session.setLocalDate(now.atZone(zone).toLocalDate());
        session.setMultiplier(progressService.multiplierFor(progressService.effectiveStreak(progress, zone)));
        session.setCurrentBlock(1);
        sessionRepository.save(session);

        newBlock(session, 1, now);
        for (int i = 0; i < tasks.size(); i++) {
            StudySessionTask task = new StudySessionTask();
            task.setSession(session);
            task.setPosition(i);
            task.setText(tasks.get(i));
            taskRepository.save(task);
        }
        return toDto(session, now);
    }

    @Transactional(readOnly = true)
    public Optional<StudySessionDto> active() {
        Long userId = currentUser.id();
        Instant now = clock.instant();
        return sessionRepository.findFirstByUserIdAndStatusIn(userId, OPEN).map(s -> toDto(s, now));
    }

    @Transactional
    public StudySessionResult checkin(Long id) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        ProgressDeltaBuilder delta = progressService.begin(user.getId());
        StudySession session = requireOwned(id, user.getId());
        Instant now = clock.instant();
        switch (session.getStatus()) {
            case COMPLETED -> {
                return new StudySessionResult(toDto(session, now), delta.build());
            }
            case PAUSED -> throw new ConflictException("This block expired");
            case ENDED, EXPIRED -> throw new ConflictException("This study session has finished");
            case ACTIVE -> {
            }
        }
        if (session.getUserPausedAt() != null) {
            throw new ConflictException("Resume the session first");
        }
        StudySessionBlock block = blockRepository.findBySessionIdAndBlockIndex(session.getId(), session.getCurrentBlock())
                .orElseThrow(() -> new ConflictException("This block expired"));
        if (block.getStatus() == StudyBlockStatus.CONFIRMED) {
            return new StudySessionResult(toDto(session, now), delta.build());
        }
        if (block.getStatus() != StudyBlockStatus.RUNNING || now.isAfter(block.getDueAt().plus(checkinLate(session, block, now)))) {
            throw new ConflictException("This block expired");
        }
        if (now.isBefore(block.getDueAt().minus(CHECKIN_EARLY))) {
            if (isReplay(session, now)) {
                return new StudySessionResult(toDto(session, now), delta.build());
            }
            throw new ConflictException("This block isn't finished yet");
        }
        confirm(delta, user, session, block, now);
        trackCoins(delta, session);
        roomActivity.changed(session, now);
        return new StudySessionResult(toDto(session, now), progressService.finish(delta));
    }

    Duration checkinLate(StudySession session, StudySessionBlock block, Instant now) {
        Instant seen = session.getFocusSeenAt();
        Instant started = session.getFocusStartedAt();
        if (seen != null && started != null
                && !seen.isBefore(now.minus(FOCUS_STALE))
                && !started.isAfter(block.getDueAt())) {
            return CHECKIN_LATE_FOCUSED;
        }
        return CHECKIN_LATE;
    }

    @Transactional
    public StudySessionDto focus(Long id, boolean focused) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        progressService.ensure(user.getId());
        StudySession session = requireOwned(id, user.getId());
        Instant now = clock.instant();
        if (!OPEN.contains(session.getStatus())) {
            return toDto(session, now);
        }
        if (focused) {
            Instant seen = session.getFocusSeenAt();
            boolean fresh = seen != null && !seen.isBefore(now.minus(FOCUS_STALE));
            if (!fresh || session.getFocusStartedAt() == null) {
                session.setFocusStartedAt(now);
            }
            session.setFocusSeenAt(now);
        } else {
            session.setFocusStartedAt(null);
            session.setFocusSeenAt(null);
        }
        return toDto(session, now);
    }

    @Transactional
    public StudySessionDto pause(Long id) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        progressService.ensure(user.getId());
        StudySession session = requireOwned(id, user.getId());
        if (session.getStatus() != StudySessionStatus.ACTIVE) {
            throw new ConflictException("Only a running session can be paused");
        }
        Instant now = clock.instant();
        if (session.getUserPausedAt() != null) {
            return toDto(session, now);
        }
        StudySessionBlock block = blockRepository.findBySessionIdAndBlockIndex(session.getId(), session.getCurrentBlock())
                .filter(b -> b.getStatus() == StudyBlockStatus.RUNNING)
                .orElseThrow(() -> new ConflictException("This block expired"));
        if (!now.isBefore(block.getDueAt().minus(CHECKIN_EARLY))) {
            throw new ConflictException("Check in first");
        }
        session.setUserPausedAt(now);
        roomActivity.changed(session, now);
        return toDto(session, now);
    }

    @Transactional(noRollbackFor = ConflictException.class)
    public StudySessionDto resume(Long id) {
        User user = currentUser.entity();
        ProgressDeltaBuilder delta = progressService.begin(user.getId());
        StudySession session = requireOwned(id, user.getId());
        Instant now = clock.instant();
        if (session.getStatus() == StudySessionStatus.ACTIVE && session.getUserPausedAt() != null) {
            if (session.getUserPausedAt().isBefore(now.minus(USER_PAUSE_LIMIT))) {
                close(delta, session, now);
                trackCoins(delta, session);
                progressService.finish(delta);
                roomActivity.changed(session, now);
                throw new ConflictException("This session ended after 30 minutes paused");
            }
            Duration held = Duration.between(session.getUserPausedAt(), now);
            blockRepository.findBySessionIdAndBlockIndex(session.getId(), session.getCurrentBlock())
                    .filter(b -> b.getStatus() == StudyBlockStatus.RUNNING)
                    .ifPresent(b -> {
                        b.setStartedAt(b.getStartedAt().plus(held));
                        b.setDueAt(b.getDueAt().plus(held));
                    });
            session.setUserPausedAt(null);
            roomActivity.changed(session, now);
            return toDto(session, now);
        }
        if (session.getStatus() != StudySessionStatus.PAUSED) {
            throw new ConflictException("This study session isn't paused");
        }
        if (session.getPausedAt() != null && session.getPausedAt().isBefore(now.minus(PAUSE_LIMIT))) {
            session.setStatus(StudySessionStatus.EXPIRED);
            session.setEndedAt(now);
            awardOnClose(delta, session);
            progressService.finish(delta);
            roomActivity.changed(session, now);
            throw new ConflictException("This session expired");
        }
        if (session.getCurrentBlock() >= session.getPlannedBlocks()) {
            throw new ConflictException("There are no blocks left in this session");
        }
        int next = session.getCurrentBlock() + 1;
        newBlock(session, next, now);
        session.setCurrentBlock(next);
        session.setStatus(StudySessionStatus.ACTIVE);
        session.setPausedAt(null);
        roomActivity.changed(session, now);
        return toDto(session, now);
    }

    @Transactional
    public StudySessionDto addTask(Long id, String text) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        progressService.ensure(user.getId());
        StudySession session = requireOwned(id, user.getId());
        requireOpen(session);
        String clean = cleanTask(text);
        List<StudySessionTask> existing = taskRepository.findBySessionIdOrderByPosition(session.getId());
        if (existing.size() >= MAX_TASKS) {
            throw new BadRequestException("You can add up to 10 tasks");
        }
        StudySessionTask task = new StudySessionTask();
        task.setSession(session);
        task.setPosition(existing.stream().mapToInt(StudySessionTask::getPosition).max().orElse(-1) + 1);
        task.setText(clean);
        taskRepository.save(task);
        Instant now = clock.instant();
        roomActivity.changed(session, now);
        return toDto(session, now);
    }

    @Transactional
    public StudySessionDto deleteTask(Long id, Long taskId) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        progressService.ensure(user.getId());
        StudySession session = requireOwned(id, user.getId());
        StudySessionTask task = taskRepository.findByIdAndSessionId(taskId, session.getId())
                .orElseThrow(() -> new NotFoundException("Task not found"));
        requireOpen(session);
        if (task.getXpAwarded() > 0) {
            throw new ConflictException("Tasks that earned XP can't be removed");
        }
        taskRepository.delete(task);
        Instant now = clock.instant();
        roomActivity.changed(session, now);
        return toDto(session, now);
    }

    @Transactional
    public StudySessionResult setTaskDone(Long id, Long taskId, boolean done) {
        return updateTask(id, taskId, done, null);
    }

    @Transactional
    public StudySessionResult updateTask(Long id, Long taskId, Boolean done, String text) {
        if (done == null && text == null) {
            throw new BadRequestException("Nothing to update");
        }
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        ProgressDeltaBuilder delta = progressService.begin(user.getId());
        StudySession session = requireOwned(id, user.getId());
        StudySessionTask task = taskRepository.findByIdAndSessionId(taskId, session.getId())
                .orElseThrow(() -> new NotFoundException("Task not found"));
        requireOpen(session);
        Instant now = clock.instant();
        if (text != null) {
            task.setText(cleanTask(text));
        }
        roomActivity.changed(session, now);
        if (done == null) {
            return new StudySessionResult(toDto(session, now), progressService.finish(delta));
        }
        if (done) {
            if (task.getDoneAt() == null) {
                task.setDoneAt(now);
            }
            if (session.getCreditedMinutes() > 0 && isPayable(session, task)) {
                int minutesToday = sessionRepository.sumCreditedMinutesByUserIdAndLocalDate(
                        user.getId(), session.getLocalDate());
                payTasks(delta, session, List.of(task), minutesToday);
            }
        } else {
            task.setDoneAt(null);
        }
        trackCoins(delta, session);
        return new StudySessionResult(toDto(session, now), progressService.finish(delta));
    }

    @Transactional
    public StudySessionResult end(Long id) {
        User user = currentUser.entity();
        ProgressDeltaBuilder delta = progressService.begin(user.getId());
        StudySession session = requireOwned(id, user.getId());
        if (!OPEN.contains(session.getStatus())) {
            throw new ConflictException("This study session has already finished");
        }
        Instant now = clock.instant();
        close(delta, session, now);
        trackCoins(delta, session);
        roomActivity.changed(session, now);
        return new StudySessionResult(toDto(session, now), progressService.finish(delta));
    }

    @Transactional(readOnly = true)
    public StudySessionRecap recap(Long id) {
        Long userId = currentUser.id();
        StudySession session = requireOwned(id, userId);
        return new StudySessionRecap(toDto(session, clock.instant()), session.getCoinsAwarded(),
                chestService.sessionChests(userId, id));
    }

    @Transactional(readOnly = true)
    public PageResponse<StudySessionSummaryDto> history(int page, int size) {
        Long userId = currentUser.id();
        Slice<StudySession> sessions = sessionRepository.findByUserIdOrderByStartedAtDesc(userId,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE)));
        List<StudySessionSummaryDto> items = sessions.getContent().stream().map(this::toSummary).toList();
        return new PageResponse<>(items, sessions.hasNext());
    }

    @Transactional(readOnly = true)
    public StreakWeekDto streakWeek() {
        User user = currentUser.entity();
        UserProgress progress = progressService.current(user.getId());
        ZoneId zone = progressService.readProgressZone(progress, user);
        LocalDate today = progressService.today(zone);
        int streak = progressService.effectiveStreak(progress, zone);
        LocalDate sunday = StreakRestoreService.weekStart(today);
        Set<LocalDate> qualified = new HashSet<>(sessionRepository.qualifiedDates(
                user.getId(), sunday, sunday.plusDays(6), QUALIFY_MINUTES));
        Set<LocalDate> restored = streakRestoreService.restoredDates(user.getId(), sunday, sunday.plusDays(6));
        List<StreakDayDto> week = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate date = sunday.plusDays(i);
            week.add(new StreakDayDto(date, DAY_LABELS[i], qualified.contains(date), date.equals(today),
                    restored.contains(date)));
        }
        BrokenStreakDto broken = streakRestoreService.brokenStreak(progress, today)
                .map(b -> new BrokenStreakDto(b.lostStreak(), b.missedDays()))
                .orElse(null);
        return new StreakWeekDto(
                streak,
                progress.getStreakBest(),
                progressService.multiplierFor(streak).doubleValue(),
                sessionRepository.sumCreditedMinutesByUserIdAndLocalDate(user.getId(), today),
                today,
                week,
                streakRestoreService.restoresLeft(user.getId(), today),
                broken);
    }

    @Transactional(readOnly = true)
    public List<SweepTarget> overdueBlocks() {
        Instant now = clock.instant();
        Instant cutoff = now.minus(CHECKIN_LATE_FOCUSED);
        return blockRepository.findByStatusAndDueAtBefore(StudyBlockStatus.RUNNING, cutoff).stream()
                .filter(b -> isRunning(b.getSession()))
                .filter(b -> now.isAfter(b.getDueAt().plus(checkinLate(b.getSession(), b, now))))
                .map(b -> new SweepTarget(b.getSession().getUser().getId(), b.getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SweepTarget> dueUnnotifiedBlocks() {
        return blockRepository.findByStatusAndDueAtBeforeAndNotifiedAtIsNull(StudyBlockStatus.RUNNING, clock.instant())
                .stream()
                .filter(b -> isRunning(b.getSession()))
                .map(b -> new SweepTarget(b.getSession().getUser().getId(), b.getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SweepTarget> stalePausedSessions() {
        Instant cutoff = clock.instant().minus(PAUSE_LIMIT);
        return sessionRepository.findByStatusAndPausedAtBefore(StudySessionStatus.PAUSED, cutoff).stream()
                .map(s -> new SweepTarget(s.getUser().getId(), s.getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SweepTarget> staleUserPauses() {
        Instant cutoff = clock.instant().minus(USER_PAUSE_LIMIT);
        return sessionRepository.findByStatusAndUserPausedAtBefore(StudySessionStatus.ACTIVE, cutoff).stream()
                .map(s -> new SweepTarget(s.getUser().getId(), s.getId()))
                .toList();
    }

    @Transactional
    public boolean endStalePause(Long userId, Long sessionId) {
        ProgressDeltaBuilder delta = progressService.begin(userId);
        StudySession session = sessionRepository.findByIdAndUserId(sessionId, userId).orElse(null);
        Instant now = clock.instant();
        if (session == null || session.getStatus() != StudySessionStatus.ACTIVE || session.getUserPausedAt() == null
                || !session.getUserPausedAt().isBefore(now.minus(USER_PAUSE_LIMIT))) {
            return false;
        }
        close(delta, session, now);
        trackCoins(delta, session);
        progressService.finish(delta);
        roomActivity.changed(session, now);
        return true;
    }

    @Transactional
    public boolean missBlock(Long userId, Long blockId) {
        ProgressDeltaBuilder delta = progressService.begin(userId);
        StudySessionBlock block = blockRepository.findById(blockId).orElse(null);
        Instant now = clock.instant();
        if (block == null || block.getStatus() != StudyBlockStatus.RUNNING
                || !now.isAfter(block.getDueAt().plus(checkinLate(block.getSession(), block, now)))) {
            return false;
        }
        StudySession session = block.getSession();
        if (!isRunning(session) || !session.getUser().getId().equals(userId)) {
            return false;
        }
        block.setStatus(StudyBlockStatus.MISSED);
        if (block.getBlockIndex() >= session.getPlannedBlocks()) {
            session.setStatus(StudySessionStatus.EXPIRED);
            session.setEndedAt(now);
            awardOnClose(delta, session);
            progressService.finish(delta);
        } else {
            session.setStatus(StudySessionStatus.PAUSED);
            session.setPausedAt(now);
        }
        roomActivity.changed(session, now);
        return true;
    }

    @Transactional
    public boolean markNotified(Long userId, Long blockId) {
        progressService.ensure(userId);
        StudySessionBlock block = blockRepository.findById(blockId).orElse(null);
        Instant now = clock.instant();
        if (block == null || block.getStatus() != StudyBlockStatus.RUNNING || block.getNotifiedAt() != null
                || block.getDueAt().isAfter(now)) {
            return false;
        }
        StudySession session = block.getSession();
        if (!isRunning(session) || !session.getUser().getId().equals(userId)) {
            return false;
        }
        block.setNotifiedAt(now);
        return true;
    }

    @Transactional
    public boolean expire(Long userId, Long sessionId) {
        ProgressDeltaBuilder delta = progressService.begin(userId);
        StudySession session = sessionRepository.findByIdAndUserId(sessionId, userId).orElse(null);
        Instant now = clock.instant();
        if (session == null || session.getStatus() != StudySessionStatus.PAUSED || session.getPausedAt() == null
                || !session.getPausedAt().isBefore(now.minus(PAUSE_LIMIT))) {
            return false;
        }
        session.setStatus(StudySessionStatus.EXPIRED);
        session.setEndedAt(now);
        awardOnClose(delta, session);
        progressService.finish(delta);
        roomActivity.changed(session, now);
        return true;
    }

    static BigDecimal dayFactor(int minutesToday) {
        if (minutesToday <= FULL_RATE_MINUTES) {
            return BigDecimal.ONE;
        }
        if (minutesToday <= HALF_RATE_MINUTES) {
            return HALF;
        }
        return BigDecimal.ZERO;
    }

    static int scaled(int base, BigDecimal multiplier, BigDecimal factor) {
        return BigDecimal.valueOf(base).multiply(multiplier).multiply(factor)
                .setScale(0, RoundingMode.HALF_UP).intValue();
    }

    static int curve(int base, BigDecimal multiplier, int minutesBefore, int minutes) {
        if (base <= 0 || minutes <= 0) {
            return 0;
        }
        int full = clamp(FULL_RATE_MINUTES - minutesBefore, minutes);
        int half = clamp(Math.min(minutesBefore + minutes, HALF_RATE_MINUTES)
                - Math.max(minutesBefore, FULL_RATE_MINUTES), minutes);
        return BigDecimal.valueOf(base)
                .multiply(multiplier)
                .multiply(BigDecimal.valueOf(2L * full + half))
                .divide(BigDecimal.valueOf(2L * minutes), 0, RoundingMode.HALF_UP)
                .intValue();
    }

    private static int clamp(int value, int max) {
        return Math.max(0, Math.min(value, max));
    }

    private Plan plan(StartSessionRequest req) {
        if (req.mode() == null) {
            throw new BadRequestException("Pick a session mode");
        }
        return switch (req.mode()) {
            case POMODORO -> {
                int blocks = req.blocks() == null ? POMODORO_DEFAULT_BLOCKS : req.blocks();
                if (blocks < 1 || blocks > MAX_POMODORO_BLOCKS) {
                    throw new BadRequestException("Pomodoro sessions need at least 1 block and can't run past a day");
                }
                yield new Plan(StudySessionMode.POMODORO, blocks, POMODORO_BLOCK_MINUTES, POMODORO_BREAK_MINUTES);
            }
            case TIMER -> {
                int minutes = req.minutes() == null ? TIMER_DEFAULT_MINUTES : req.minutes();
                if (minutes < TIMER_BLOCK_MINUTES || minutes > MAX_TIMER_MINUTES || minutes % TIMER_BLOCK_MINUTES != 0) {
                    throw new BadRequestException("Timer sessions run in 30-minute steps and can't run past a day");
                }
                yield new Plan(StudySessionMode.TIMER, minutes / TIMER_BLOCK_MINUTES, TIMER_BLOCK_MINUTES, 0);
            }
        };
    }

    public static boolean isRunning(StudySession session) {
        return session.getStatus() == StudySessionStatus.ACTIVE && session.getUserPausedAt() == null;
    }

    private static void requireOpen(StudySession session) {
        if (!OPEN.contains(session.getStatus())) {
            throw new ConflictException("This study session has finished");
        }
    }

    private static String cleanTask(String text) {
        String clean = text == null ? "" : text.trim();
        if (clean.isEmpty()) {
            throw new BadRequestException("Tasks can't be empty");
        }
        if (clean.length() > MAX_TASK_LENGTH) {
            throw new BadRequestException("Tasks can be at most 200 characters");
        }
        return clean;
    }

    private void close(ProgressDeltaBuilder delta, StudySession session, Instant now) {
        if (session.getStatus() == StudySessionStatus.ACTIVE) {
            Instant at = session.getUserPausedAt() != null ? session.getUserPausedAt() : now;
            blockRepository.findBySessionIdAndBlockIndex(session.getId(), session.getCurrentBlock())
                    .filter(b -> b.getStatus() == StudyBlockStatus.RUNNING)
                    .ifPresent(b -> settleRunningBlock(delta, session, b, at));
        }
        session.setStatus(StudySessionStatus.ENDED);
        session.setEndedAt(now);
        session.setUserPausedAt(null);
        awardOnClose(delta, session);
    }

    private void awardOnClose(ProgressDeltaBuilder delta, StudySession session) {
        if (session.getChestsAwarded() > 0) {
            return;
        }
        int confirmed = (int) blockRepository.findBySessionIdOrderByBlockIndex(session.getId()).stream()
                .filter(b -> b.getStatus() == StudyBlockStatus.CONFIRMED)
                .count();
        if (confirmed == 0 || sessionRepository.countByUserIdAndLocalDateAndChestsAwardedGreaterThan(
                session.getUser().getId(), session.getLocalDate(), 0) >= CHEST_SESSIONS_PER_DAY) {
            return;
        }
        List<Chest> chests = chestService.grantSessionChests(delta, session.getId(), confirmed,
                session.getLocalDate());
        session.setChestsAwarded(chests.size());
    }

    private static void trackCoins(ProgressDeltaBuilder delta, StudySession session) {
        session.setCoinsAwarded(session.getCoinsAwarded() + delta.coinsGainedSoFar());
    }

    private List<String> cleanTasks(List<String> raw) {
        if (raw == null) {
            return List.of();
        }
        List<String> tasks = raw.stream()
                .filter(t -> t != null && !t.isBlank())
                .map(String::trim)
                .toList();
        if (tasks.size() > MAX_TASKS) {
            throw new BadRequestException("You can add up to 10 tasks");
        }
        if (tasks.stream().anyMatch(t -> t.length() > MAX_TASK_LENGTH)) {
            throw new BadRequestException("Tasks can be at most 200 characters");
        }
        return tasks;
    }

    private StudySession requireOwned(Long id, Long userId) {
        return sessionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new NotFoundException("Study session not found"));
    }

    private StudySessionBlock newBlock(StudySession session, int index, Instant startedAt) {
        StudySessionBlock block = new StudySessionBlock();
        block.setSession(session);
        block.setBlockIndex(index);
        block.setStartedAt(startedAt);
        block.setDueAt(startedAt.plus(Duration.ofMinutes(session.getBlockMinutes())));
        block.setStatus(StudyBlockStatus.RUNNING);
        return blockRepository.save(block);
    }

    private boolean isReplay(StudySession session, Instant now) {
        if (session.getCurrentBlock() <= 1) {
            return false;
        }
        return blockRepository.findBySessionIdAndBlockIndex(session.getId(), session.getCurrentBlock() - 1)
                .filter(b -> b.getStatus() == StudyBlockStatus.CONFIRMED && b.getConfirmedAt() != null)
                .map(b -> !b.getConfirmedAt().isBefore(now.minus(REPLAY_WINDOW)))
                .orElse(false);
    }

    private void confirm(ProgressDeltaBuilder delta, User user, StudySession session, StudySessionBlock block,
                         Instant now) {
        int minutes = session.getBlockMinutes();
        int before = sessionRepository.sumCreditedMinutesByUserIdAndLocalDate(user.getId(), session.getLocalDate());
        block.setGroupBonus(groupBonus(session, block, now));
        int xp = curve(2 * minutes + 10, session.getMultiplier().add(block.getGroupBonus()), before, minutes);
        block.setStatus(StudyBlockStatus.CONFIRMED);
        block.setConfirmedAt(now);
        block.setCreditedMinutes(minutes);
        int granted = progressService.grantXp(delta, XpSource.STUDY_BLOCK, xp,
                "study-block:" + block.getId(), block.getId());
        block.setXpAwarded(granted);
        credit(delta, session, before, minutes, granted);

        if (block.getBlockIndex() >= session.getPlannedBlocks()) {
            complete(delta, session, before + minutes, now);
            return;
        }
        int next = block.getBlockIndex() + 1;
        newBlock(session, next, now.plus(Duration.ofMinutes(session.getBreakMinutes())));
        session.setCurrentBlock(next);
    }

    private void complete(ProgressDeltaBuilder delta, StudySession session, int minutesToday, Instant now) {
        session.setStatus(StudySessionStatus.COMPLETED);
        session.setEndedAt(now);
        awardOnClose(delta, session);
        if (session.getPlannedMinutes() < BONUS_MIN_PLANNED_MINUTES) {
            return;
        }
        List<BigDecimal> bonuses = blockRepository.findBySessionIdOrderByBlockIndex(session.getId()).stream()
                .filter(b -> b.getStatus() == StudyBlockStatus.CONFIRMED)
                .map(StudySessionBlock::getGroupBonus)
                .toList();
        if (bonuses.size() < session.getPlannedBlocks()) {
            return;
        }
        BigDecimal multiplier = session.getMultiplier().add(GroupBoost.average(bonuses));
        int granted = progressService.grantXp(delta, XpSource.STUDY_COMPLETE,
                scaled(COMPLETE_BONUS, multiplier, dayFactor(minutesToday)),
                "study-complete:" + session.getId(), session.getId());
        session.setXpAwarded(session.getXpAwarded() + granted);
    }

    private void settleRunningBlock(ProgressDeltaBuilder delta, StudySession session, StudySessionBlock block,
                                    Instant now) {
        if (now.isAfter(block.getDueAt().plus(checkinLate(session, block, now)))) {
            block.setStatus(StudyBlockStatus.MISSED);
            return;
        }
        long elapsed = Duration.between(block.getStartedAt(), now).toMinutes();
        if (elapsed < PARTIAL_MIN_MINUTES) {
            blockRepository.delete(block);
            return;
        }
        int minutes = (int) Math.min(elapsed, session.getBlockMinutes());
        int before = sessionRepository.sumCreditedMinutesByUserIdAndLocalDate(
                session.getUser().getId(), session.getLocalDate());
        block.setGroupBonus(groupBonus(session, block, now));
        int xp = curve(2 * minutes, session.getMultiplier().add(block.getGroupBonus()), before, minutes);
        block.setStatus(StudyBlockStatus.PARTIAL);
        block.setCreditedMinutes(minutes);
        int granted = progressService.grantXp(delta, XpSource.STUDY_PARTIAL, xp,
                "study-block:" + block.getId(), block.getId());
        block.setXpAwarded(granted);
        credit(delta, session, before, minutes, granted);
    }

    private BigDecimal groupBonus(StudySession session, StudySessionBlock block, Instant at) {
        if (session.getRoom() == null) {
            return BigDecimal.ZERO.setScale(2);
        }
        Instant now = clock.instant();
        Instant from = block.getStartedAt();
        Instant to = earlier(at, block.getDueAt());
        List<GroupBoost.Stretch> others = blockRepository.findOthersInRoom(
                        session.getRoom().getId(), session.getUser().getId(), from, to).stream()
                .filter(b -> b.getStatus() != StudyBlockStatus.RUNNING || stillStudying(b, now))
                .map(b -> new GroupBoost.Stretch(b.getSession().getUser().getId(), b.getStartedAt(),
                        studiedUntil(b, now)))
                .toList();
        return GroupBoost.forBlock(from, to, others);
    }

    private boolean stillStudying(StudySessionBlock block, Instant now) {
        return isRunning(block.getSession())
                && !now.isAfter(block.getDueAt().plus(checkinLate(block.getSession(), block, now)));
    }

    private static Instant studiedUntil(StudySessionBlock block, Instant now) {
        return switch (block.getStatus()) {
            case CONFIRMED -> block.getConfirmedAt() == null
                    ? block.getDueAt() : earlier(block.getConfirmedAt(), block.getDueAt());
            case PARTIAL -> block.getStartedAt().plus(Duration.ofMinutes(block.getCreditedMinutes()));
            case RUNNING -> earlier(now, block.getDueAt());
            case MISSED -> block.getStartedAt();
        };
    }

    private static Instant earlier(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }

    private void credit(ProgressDeltaBuilder delta, StudySession session, int before, int minutes, int xp) {
        boolean firstCredit = session.getCreditedMinutes() == 0 && minutes > 0;
        session.setCreditedMinutes(session.getCreditedMinutes() + minutes);
        session.setXpAwarded(session.getXpAwarded() + xp);
        if (before + minutes >= QUALIFY_MINUTES) {
            progressService.recordQualifiedDay(delta, session.getLocalDate());
        }
        if (firstCredit) {
            List<StudySessionTask> pending = taskRepository.findBySessionIdOrderByPosition(session.getId()).stream()
                    .filter(t -> isPayable(session, t))
                    .toList();
            payTasks(delta, session, pending, before + minutes);
        }
    }

    private boolean isPayable(StudySession session, StudySessionTask task) {
        return task.getDoneAt() != null
                && task.getXpAwarded() == 0
                && task.getPosition() < TASK_XP_POSITIONS
                && !task.getDoneAt().isBefore(session.getStartedAt().plus(TASK_XP_DELAY));
    }

    private void payTasks(ProgressDeltaBuilder delta, StudySession session, List<StudySessionTask> tasks,
                          int minutesToday) {
        if (tasks.isEmpty()) {
            return;
        }
        int xp = scaled(TASK_XP, BigDecimal.ONE, dayFactor(minutesToday));
        if (xp <= 0) {
            return;
        }
        long paidToday = taskRepository.countPaidByUserIdAndLocalDate(session.getUser().getId(), session.getLocalDate());
        for (StudySessionTask task : tasks) {
            if (paidToday >= MAX_PAID_TASKS_PER_DAY) {
                return;
            }
            int granted = progressService.grantXp(delta, XpSource.STUDY_TASK, xp,
                    "study-task:" + task.getId(), task.getId());
            if (granted > 0) {
                task.setXpAwarded(granted);
                session.setXpAwarded(session.getXpAwarded() + granted);
                paidToday++;
            }
        }
    }

    private StudySessionDto toDto(StudySession s, Instant now) {
        List<StudySessionBlock> blocks = blockRepository.findBySessionIdOrderByBlockIndex(s.getId());
        List<StudySessionTask> tasks = taskRepository.findBySessionIdOrderByPosition(s.getId());
        StudySessionBlock running = s.getStatus() == StudySessionStatus.ACTIVE
                ? blocks.stream().filter(b -> b.getStatus() == StudyBlockStatus.RUNNING).findFirst().orElse(null)
                : null;
        return new StudySessionDto(
                s.getId(),
                s.getMode(),
                s.getStatus(),
                s.getPlannedBlocks(),
                s.getBlockMinutes(),
                s.getBreakMinutes(),
                s.getPlannedMinutes(),
                s.getStartedAt(),
                s.getEndedAt(),
                s.getCurrentBlock(),
                running == null ? null : running.getDueAt().minus(CHECKIN_EARLY),
                running == null ? null : running.getDueAt().plus(checkinLate(s, running, now)),
                s.getCreditedMinutes(),
                s.getXpAwarded(),
                s.getMultiplier().doubleValue(),
                tasks.stream().map(StudySessionTaskDto::from).toList(),
                blocks.stream().map(StudySessionBlockDto::from).toList(),
                s.getUserPausedAt(),
                now,
                s.getRoom() == null ? null : s.getRoom().getCode());
    }

    private StudySessionSummaryDto toSummary(StudySession s) {
        List<StudySessionTask> tasks = taskRepository.findBySessionIdOrderByPosition(s.getId());
        int done = (int) tasks.stream().filter(t -> t.getDoneAt() != null).count();
        return new StudySessionSummaryDto(s.getId(), s.getMode(), s.getStatus(), s.getStartedAt(), s.getEndedAt(),
                s.getPlannedMinutes(), s.getCreditedMinutes(), s.getXpAwarded(), done, tasks.size());
    }
}
