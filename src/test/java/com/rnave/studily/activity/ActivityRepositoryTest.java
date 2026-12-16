package com.rnave.studily.activity;

import com.rnave.studily.activity.ActivityRepository.FriendRow;
import com.rnave.studily.activity.ActivityRepository.TaskCounts;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestRepository;
import com.rnave.studily.friend.FriendRequestStatus;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.studysession.StudySessionTask;
import com.rnave.studily.studysession.StudySessionTaskRepository;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ActivityRepositoryTest {

    private static final Instant NOW = Instant.parse("2026-12-15T12:00:00Z");

    @Autowired
    private ActivityRepository activityRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FriendRequestRepository friendRequestRepository;

    @Autowired
    private StudySessionRepository sessionRepository;

    @Autowired
    private StudySessionTaskRepository taskRepository;

    private final List<User> created = new ArrayList<>();

    @AfterEach
    void cleanUp() {
        for (User user : created) {
            userRepository.deleteById(user.getId());
        }
        created.clear();
    }

    @Test
    void findFriends_returnsAcceptedFriendsInEitherDirection() {
        User me = newUser("me");
        User invitedByMe = newUser("sent");
        User invitedMe = newUser("received");
        befriend(me, invitedByMe);
        befriend(invitedMe, me);

        List<FriendRow> rows = activityRepository.findFriends(me.getId(), NOW);

        assertThat(rows).extracting(FriendRow::userId)
                .containsExactlyInAnyOrder(invitedByMe.getId(), invitedMe.getId());
    }

    @Test
    void findFriends_leavesOutStrangersPendingRequestsAndTheCallerThemselves() {
        User me = newUser("me");
        User stranger = newUser("stranger");
        User pendingOut = newUser("pendingout");
        User pendingIn = newUser("pendingin");
        request(me, pendingOut, FriendRequestStatus.PENDING);
        request(pendingIn, me, FriendRequestStatus.PENDING);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), stranger.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), pendingOut.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), pendingIn.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), me.getId(), NOW)).isEmpty();
    }

    @Test
    void findFriends_doesNotLeakAnotherUsersFriends() {
        User me = newUser("me");
        User other = newUser("other");
        User theirFriend = newUser("theirfriend");
        befriend(other, theirFriend);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), theirFriend.getId(), NOW)).isEmpty();
    }

    @Test
    void findFriends_exFriendDisappearsOnceTheRequestIsRemoved() {
        User me = newUser("me");
        User exFriend = newUser("ex");
        FriendRequest link = befriend(me, exFriend);
        assertThat(activityRepository.findFriend(me.getId(), exFriend.getId(), NOW)).isPresent();

        friendRequestRepository.deleteById(link.getId());

        assertThat(activityRepository.findFriends(me.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), exFriend.getId(), NOW)).isEmpty();
    }

    @Test
    void findFriends_leavesOutBannedFriends() {
        User me = newUser("me");
        User banned = newUser("banned");
        banned.setBanned(true);
        userRepository.save(banned);
        befriend(me, banned);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), banned.getId(), NOW)).isEmpty();
    }

    @Test
    void findFriends_leavesOutCurrentlySuspendedFriendsButKeepsExpiredSuspensions() {
        User me = newUser("me");
        User suspended = newUser("suspended");
        suspended.setSuspendedUntil(NOW.plusSeconds(3600));
        userRepository.save(suspended);
        User served = newUser("served");
        served.setSuspendedUntil(NOW.minusSeconds(3600));
        userRepository.save(served);
        befriend(me, suspended);
        befriend(me, served);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).extracting(FriendRow::userId)
                .containsExactly(served.getId());
        assertThat(activityRepository.findFriend(me.getId(), suspended.getId(), NOW)).isEmpty();
        assertThat(activityRepository.findFriend(me.getId(), served.getId(), NOW)).isPresent();
    }

    @Test
    void findFriends_suspensionIsJudgedAtTheGivenInstant() {
        User me = newUser("me");
        User friend = newUser("friend");
        friend.setSuspendedUntil(NOW);
        userRepository.save(friend);
        befriend(me, friend);

        assertThat(activityRepository.findFriends(me.getId(), NOW.minusSeconds(1))).isEmpty();
        assertThat(activityRepository.findFriends(me.getId(), NOW.plusSeconds(1))).hasSize(1);
    }

    @Test
    void findFriends_sessionActiveOnlyForAnActiveSession() {
        User me = newUser("me");
        User active = newUser("active");
        User paused = newUser("paused");
        User ended = newUser("ended");
        User completed = newUser("completed");
        User expired = newUser("expired");
        User none = newUser("none");
        for (User friend : List.of(active, paused, ended, completed, expired, none)) {
            befriend(me, friend);
        }
        session(active, StudySessionStatus.ACTIVE);
        session(paused, StudySessionStatus.PAUSED);
        session(ended, StudySessionStatus.ENDED);
        session(completed, StudySessionStatus.COMPLETED);
        session(expired, StudySessionStatus.EXPIRED);

        List<FriendRow> rows = activityRepository.findFriends(me.getId(), NOW);

        assertThat(rows).hasSize(6);
        assertThat(rows).filteredOn(FriendRow::sessionActive).extracting(FriendRow::userId)
                .containsExactly(active.getId());
    }

    @Test
    void findFriends_anActiveSessionThatTheUserPausedIsStillActive() {
        User me = newUser("me");
        User friend = newUser("friend");
        befriend(me, friend);
        StudySession session = session(friend, StudySessionStatus.ACTIVE);
        session.setUserPausedAt(NOW.minusSeconds(120));
        sessionRepository.save(session);

        assertThat(activityRepository.findFriend(me.getId(), friend.getId(), NOW).orElseThrow().sessionActive())
                .isTrue();
    }

    @Test
    void findFriends_yieldsOneRowPerFriendEvenWithManySessionsAndRequests() {
        User me = newUser("me");
        User friend = newUser("friend");
        befriend(me, friend);
        session(friend, StudySessionStatus.ACTIVE);
        session(friend, StudySessionStatus.ENDED);
        session(friend, StudySessionStatus.COMPLETED);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).hasSize(1);
    }

    @Test
    void findFriends_yieldsOneRowWhenBothDirectionsAreAccepted() {
        User me = newUser("me");
        User friend = newUser("friend");
        befriend(me, friend);
        befriend(friend, me);

        assertThat(activityRepository.findFriends(me.getId(), NOW)).hasSize(1);
        assertThat(activityRepository.findFriend(me.getId(), friend.getId(), NOW)).isPresent();
    }

    @Test
    void findFriends_carriesTheSharingSettingsAndDefaultsThemToOn() {
        User me = newUser("me");
        User defaults = newUser("defaults");
        User hidden = newUser("hidden");
        hidden.setShareOnlineStatus(false);
        hidden.setShareSessionStatus(false);
        hidden.setShareSessionView(false);
        userRepository.save(hidden);
        befriend(me, defaults);
        befriend(me, hidden);

        FriendRow on = activityRepository.findFriend(me.getId(), defaults.getId(), NOW).orElseThrow();
        FriendRow off = activityRepository.findFriend(me.getId(), hidden.getId(), NOW).orElseThrow();

        assertThat(on.shareOnlineStatus()).isTrue();
        assertThat(on.shareSessionStatus()).isTrue();
        assertThat(on.shareSessionView()).isTrue();
        assertThat(off.shareOnlineStatus()).isFalse();
        assertThat(off.shareSessionStatus()).isFalse();
        assertThat(off.shareSessionView()).isFalse();
    }

    @Test
    void countTasks_countsDoneAndTotalForOneSessionOnly() {
        User user = newUser("tasker");
        User other = newUser("other");
        StudySession session = session(user, StudySessionStatus.ACTIVE);
        StudySession otherSession = session(other, StudySessionStatus.ACTIVE);
        task(session, 0, true);
        task(session, 1, true);
        task(session, 2, false);
        task(otherSession, 0, true);

        assertThat(activityRepository.countTasks(session.getId())).isEqualTo(new TaskCounts(2, 3));
        assertThat(activityRepository.countTasks(otherSession.getId())).isEqualTo(new TaskCounts(1, 1));
    }

    @Test
    void countTasks_isZeroForASessionWithoutTasks() {
        StudySession session = session(newUser("empty"), StudySessionStatus.ACTIVE);

        assertThat(activityRepository.countTasks(session.getId())).isEqualTo(new TaskCounts(0, 0));
    }

    private User newUser(String prefix) {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setEmail(prefix + "-" + tag + "@example.test");
        user.setUsername(prefix + tag);
        user.setName(prefix + " " + tag);
        user.setPasswordHash("x");
        user.setEmailVerified(true);
        User saved = userRepository.save(user);
        created.add(saved);
        return saved;
    }

    private FriendRequest befriend(User requester, User addressee) {
        return request(requester, addressee, FriendRequestStatus.ACCEPTED);
    }

    private FriendRequest request(User requester, User addressee, FriendRequestStatus status) {
        FriendRequest request = new FriendRequest();
        request.setRequester(requester);
        request.setAddressee(addressee);
        request.setStatus(status);
        return friendRequestRepository.save(request);
    }

    private StudySession session(User user, StudySessionStatus status) {
        StudySession session = new StudySession();
        session.setUser(user);
        session.setMode(StudySessionMode.POMODORO);
        session.setPlannedBlocks(2);
        session.setBlockMinutes(25);
        session.setBreakMinutes(5);
        session.setPlannedMinutes(50);
        session.setStatus(status);
        session.setStartedAt(NOW);
        session.setLocalDate(LocalDate.of(2026, 12, 15));
        return sessionRepository.save(session);
    }

    private void task(StudySession session, int position, boolean done) {
        StudySessionTask task = new StudySessionTask();
        task.setSession(session);
        task.setPosition(position);
        task.setText("secret task " + position);
        task.setDoneAt(done ? NOW : null);
        taskRepository.save(task);
    }
}
