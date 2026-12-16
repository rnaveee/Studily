package com.rnave.studily.studyroom;

import com.rnave.studily.config.ConflictException;
import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.progress.ProgressService;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomMemberDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomMemberSessionDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomPreviewDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomPreviewMemberDto;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlock;
import com.rnave.studily.studysession.StudySessionBlockRepository;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionService;
import com.rnave.studily.studysession.StudySessionTask;
import com.rnave.studily.studysession.StudySessionTaskRepository;
import com.rnave.studily.user.AvatarUrls;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class StudyRoomService {

    static final int MAX_PEOPLE = 10;
    static final Duration IDLE_LIMIT = Duration.ofMinutes(30);
    static final Duration MAX_AGE = Duration.ofHours(24);

    private final StudyRoomRepository roomRepository;
    private final StudyRoomMemberRepository memberRepository;
    private final StudySessionRepository sessionRepository;
    private final StudySessionBlockRepository blockRepository;
    private final StudySessionTaskRepository taskRepository;
    private final StudySessionService sessionService;
    private final StudyRoomActivity activity;
    private final StudyRoomRateLimiter rateLimiter;
    private final ProgressService progressService;
    private final Flairs flairs;
    private final CurrentUser currentUser;
    private final Clock clock;

    public StudyRoomService(StudyRoomRepository roomRepository, StudyRoomMemberRepository memberRepository,
                            StudySessionRepository sessionRepository, StudySessionBlockRepository blockRepository,
                            StudySessionTaskRepository taskRepository, StudySessionService sessionService,
                            StudyRoomActivity activity, StudyRoomRateLimiter rateLimiter,
                            ProgressService progressService, Flairs flairs, CurrentUser currentUser, Clock clock) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.sessionRepository = sessionRepository;
        this.blockRepository = blockRepository;
        this.taskRepository = taskRepository;
        this.sessionService = sessionService;
        this.activity = activity;
        this.rateLimiter = rateLimiter;
        this.progressService = progressService;
        this.flairs = flairs;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    @Transactional
    public RoomEntryDto create(StartSessionRequest req) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        int plannedBlocks = sessionService.plannedBlocks(req);
        progressService.ensure(user.getId());
        Instant now = clock.instant();
        StudyRoom room = new StudyRoom();
        room.setCode(newCode());
        room.setHost(user);
        room.setMode(req.mode());
        room.setPlannedBlocks(plannedBlocks);
        room.setCreatedAt(now);
        room.setLastActiveAt(now);
        roomRepository.save(room);
        return enter(room, user, req, now);
    }

    @Transactional
    public RoomEntryDto join(String rawCode, StartSessionRequest req) {
        User user = currentUser.entity();
        rateLimiter.check(user.getId());
        String code = requireCode(rawCode);
        progressService.ensure(user.getId());
        StudyRoom room = roomRepository.findByCodeForUpdate(code).orElseThrow(StudyRoomService::notFound);
        Instant now = clock.instant();
        long people = sessionRepository.countByRoomIdAndStatusIn(room.getId(), StudySessionService.OPEN);
        if (isClosed(room, people > 0, now)) {
            throw new ConflictException("This room is closed");
        }
        sessionService.requireNoneOpen(user.getId());
        if (people >= MAX_PEOPLE) {
            throw new ConflictException("This room is full");
        }
        return enter(room, user, req, now);
    }

    @Transactional
    public StudySessionResult leave(String rawCode) {
        Long userId = currentUser.id();
        progressService.ensure(userId);
        StudyRoom room = requireMember(rawCode, userId);
        StudySession session = sessionRepository.findFirstByUserIdAndStatusIn(userId, StudySessionService.OPEN)
                .filter(s -> s.getRoom() != null && s.getRoom().getId().equals(room.getId()))
                .orElseThrow(() -> new ConflictException("You've already left this room"));
        return sessionService.end(session.getId());
    }

    @Transactional(readOnly = true)
    public RoomDto room(String rawCode) {
        Long userId = currentUser.id();
        return toDto(requireMember(rawCode, userId), userId, clock.instant());
    }

    @Transactional(readOnly = true)
    public RoomPreviewDto preview(String rawCode) {
        Long userId = currentUser.id();
        rateLimiter.check(userId);
        StudyRoom room = roomRepository.findByCode(requireCode(rawCode)).orElseThrow(StudyRoomService::notFound);
        List<StudySession> open = sessionRepository.findByRoomIdAndStatusIn(room.getId(), StudySessionService.OPEN);
        Map<Long, StudySession> openByUser = byUser(open);
        List<RoomPreviewMemberDto> members = memberRepository.findAllWithUser(room.getId()).stream()
                .map(StudyRoomMember::getUser)
                .filter(u -> openByUser.containsKey(u.getId()))
                .map(u -> new RoomPreviewMemberDto(u.getName(), u.getUsername(), AvatarUrls.of(u), flairs.refOf(u)))
                .toList();
        return new RoomPreviewDto(
                room.getCode(),
                hostName(room),
                room.getMode(),
                room.getPlannedBlocks(),
                (int) open.stream().filter(StudySessionService::isRunning).count(),
                members,
                open.size() >= MAX_PEOPLE,
                isClosed(room, !open.isEmpty(), clock.instant()),
                memberRepository.existsByRoomIdAndUserId(room.getId(), userId));
    }

    @Transactional
    public int closeFinished() {
        Instant now = clock.instant();
        return roomRepository.closeFinished(now, now.minus(MAX_AGE), now.minus(IDLE_LIMIT), StudySessionService.OPEN);
    }

    static boolean isClosed(StudyRoom room, boolean anyoneIn, Instant now) {
        return room.getClosedAt() != null
                || !room.getCreatedAt().isAfter(now.minus(MAX_AGE))
                || (!anyoneIn && !room.getLastActiveAt().isAfter(now.minus(IDLE_LIMIT)));
    }

    private RoomEntryDto enter(StudyRoom room, User user, StartSessionRequest req, Instant now) {
        StudySessionDto session = sessionService.startIn(room, req);
        activity.entered(room, user.getId(), now);
        return new RoomEntryDto(toDto(room, user.getId(), now), session);
    }

    private RoomDto toDto(StudyRoom room, Long viewerId, Instant now) {
        List<StudySession> sessions = sessionRepository.findByRoomId(room.getId());
        Map<Long, Integer> minutes = sessions.stream().collect(Collectors.groupingBy(
                s -> s.getUser().getId(), Collectors.summingInt(StudySession::getCreditedMinutes)));
        List<StudySession> open = sessions.stream()
                .filter(s -> StudySessionService.OPEN.contains(s.getStatus()))
                .toList();
        Map<Long, StudySession> openByUser = byUser(open);
        boolean viewerIn = openByUser.containsKey(viewerId);
        List<Long> openIds = open.stream().map(StudySession::getId).toList();
        Map<Long, List<StudySessionBlock>> blocks = blockRepository.findBySessionIdInOrderByBlockIndex(openIds).stream()
                .collect(Collectors.groupingBy(b -> b.getSession().getId()));
        Map<Long, List<StudySessionTask>> tasks = taskRepository.findBySessionIdInOrderByPosition(openIds).stream()
                .collect(Collectors.groupingBy(t -> t.getSession().getId()));

        List<RoomMemberDto> members = memberRepository.findAllWithUser(room.getId()).stream()
                .map(StudyRoomMember::getUser)
                .map(u -> {
                    StudySession session = openByUser.get(u.getId());
                    RoomMemberSessionDto shown = session == null ? null : RoomMemberSessionDto.from(session,
                            blocks.getOrDefault(session.getId(), List.of()),
                            tasks.getOrDefault(session.getId(), List.of()), now);
                    return new RoomMemberDto(u.getId(), u.getUsername(), u.getName(), AvatarUrls.of(u),
                            flairs.refOf(u),
                            session != null && StudySessionService.isRunning(session),
                            session != null,
                            minutes.getOrDefault(u.getId(), 0),
                            shown == null || viewerIn ? shown : shown.withoutTaskText());
                })
                .sorted(Comparator.comparing(RoomMemberDto::inRoom).reversed())
                .toList();
        long othersStudying = members.stream().filter(m -> m.studying() && !m.userId().equals(viewerId)).count();
        return new RoomDto(room.getCode(), room.getCreatedAt(), isClosed(room, !open.isEmpty(), now),
                GroupBoost.percentFor(othersStudying), now, members);
    }

    private static Map<Long, StudySession> byUser(List<StudySession> sessions) {
        return sessions.stream().collect(Collectors.toMap(s -> s.getUser().getId(), Function.identity(), (a, b) -> b));
    }

    private static String hostName(StudyRoom room) {
        User host = room.getHost();
        if (host == null) {
            return null;
        }
        return host.getName() == null || host.getName().isBlank() ? host.getUsername() : host.getName();
    }

    private StudyRoom requireMember(String rawCode, Long userId) {
        return roomRepository.findByCode(requireCode(rawCode))
                .filter(r -> memberRepository.existsByRoomIdAndUserId(r.getId(), userId))
                .orElseThrow(StudyRoomService::notFound);
    }

    private static String requireCode(String raw) {
        return RoomCodes.parse(raw).orElseThrow(StudyRoomService::notFound);
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Study room not found");
    }

    private String newCode() {
        String code = RoomCodes.next();
        while (roomRepository.existsByCode(code)) {
            code = RoomCodes.next();
        }
        return code;
    }
}
