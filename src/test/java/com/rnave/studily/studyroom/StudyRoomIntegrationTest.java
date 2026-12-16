package com.rnave.studily.studyroom;

import com.rnave.studily.conversation.ws.WsSessionRegistry;
import com.rnave.studily.progress.UserProgress;
import com.rnave.studily.progress.UserProgressRepository;
import com.rnave.studily.progress.XpEventRepository;
import com.rnave.studily.progress.XpSource;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomMemberDto;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlockRepository;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionService;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.studysession.StudySessionSweeper;
import com.rnave.studily.push.WebPushSender;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.mock;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(RoomTestConfig.class)
abstract class StudyRoomIntegrationTest {

    static final Instant T0 = Instant.parse("2026-12-15T17:00:00Z");
    static final LocalDate TODAY = LocalDate.of(2026, 12, 15);

    @MockitoBean
    StudySessionSweeper scheduledSessionSweeper;

    @MockitoBean
    StudyRoomSweeper scheduledRoomSweeper;

    @MockitoBean
    WsSessionRegistry wsSessionRegistry;

    @Autowired
    MutableClock clock;

    @Autowired
    StudyRoomService rooms;

    @Autowired
    StudySessionService sessions;

    @Autowired
    UserRepository userRepository;

    @Autowired
    StudyRoomRepository roomRepository;

    @Autowired
    StudyRoomMemberRepository memberRepository;

    @Autowired
    StudySessionRepository sessionRepository;

    @Autowired
    StudySessionBlockRepository blockRepository;

    @Autowired
    UserProgressRepository progressRepository;

    @Autowired
    XpEventRepository xpEventRepository;

    final List<User> users = new ArrayList<>();
    final List<String> roomCodes = new ArrayList<>();

    @BeforeEach
    void resetClock() {
        clock.set(T0);
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        for (User user : users) {
            userRepository.deleteById(user.getId());
        }
        users.clear();
        for (String code : roomCodes) {
            roomRepository.findByCode(code).ifPresent(roomRepository::delete);
        }
        roomCodes.clear();
    }

    User newUser(String prefix) {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setEmail(prefix + "-" + tag + "@example.test");
        user.setUsername(prefix + tag);
        user.setName(prefix + " " + tag);
        user.setPasswordHash("x");
        user.setEmailVerified(true);
        user.setTimezone("UTC");
        User saved = userRepository.save(user);
        users.add(saved);
        return saved;
    }

    List<User> newUsers(String prefix, int count) {
        List<User> made = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            made.add(newUser(prefix));
        }
        return made;
    }

    void as(User user) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user.getId(), null, List.of()));
    }

    void at(long secondsAfterStart) {
        clock.set(T0.plusSeconds(secondsAfterStart));
    }

    static StartSessionRequest pomodoro(int blocks, String... tasks) {
        return new StartSessionRequest(StudySessionMode.POMODORO, blocks, null, List.of(tasks));
    }

    RoomEntryDto create(User user, int blocks, String... tasks) {
        as(user);
        RoomEntryDto entry = rooms.create(pomodoro(blocks, tasks));
        roomCodes.add(entry.room().code());
        return entry;
    }

    RoomEntryDto join(User user, String code, int blocks, String... tasks) {
        as(user);
        return rooms.join(code, pomodoro(blocks, tasks));
    }

    StudySessionResult checkin(User user, Long sessionId) {
        as(user);
        return sessions.checkin(sessionId);
    }

    StudySessionResult leave(User user, String code) {
        as(user);
        return rooms.leave(code);
    }

    RoomDto view(User user, String code) {
        as(user);
        return rooms.room(code);
    }

    RoomMemberDto member(RoomDto room, User user) {
        return room.members().stream().filter(m -> m.userId().equals(user.getId())).findFirst().orElseThrow();
    }

    BigDecimal groupBonus(Long sessionId, int blockIndex) {
        return blockRepository.findBySessionIdOrderByBlockIndex(sessionId).stream()
                .filter(b -> b.getBlockIndex() == blockIndex)
                .findFirst().orElseThrow().getGroupBonus();
    }

    int xp(User user, XpSource source) {
        return xpEventRepository.sumAmountByUserIdAndSourceAndCreatedAtBetween(
                user.getId(), source, Instant.EPOCH, Instant.parse("2200-01-01T00:00:00Z"));
    }

    void sweep() {
        new StudySessionSweeper(sessions, mock(WebPushSender.class)).sweep();
    }

    void earlierMinutesToday(User user, int minutes) {
        StudySession earlier = new StudySession();
        earlier.setUser(user);
        earlier.setMode(StudySessionMode.POMODORO);
        earlier.setPlannedBlocks(1);
        earlier.setBlockMinutes(25);
        earlier.setBreakMinutes(5);
        earlier.setPlannedMinutes(25);
        earlier.setStatus(StudySessionStatus.ENDED);
        earlier.setStartedAt(T0.minus(Duration.ofHours(8)));
        earlier.setEndedAt(T0.minus(Duration.ofHours(7)));
        earlier.setLocalDate(TODAY);
        earlier.setCreditedMinutes(minutes);
        sessionRepository.save(earlier);
    }

    void streak(User user, int current, LocalDate last) {
        UserProgress progress = progressRepository.findById(user.getId()).orElseGet(() -> {
            UserProgress fresh = new UserProgress();
            fresh.setUserId(user.getId());
            return fresh;
        });
        progress.setStreakCurrent(current);
        progress.setStreakBest(current);
        progress.setStreakLastDate(last);
        progressRepository.save(progress);
    }
}
