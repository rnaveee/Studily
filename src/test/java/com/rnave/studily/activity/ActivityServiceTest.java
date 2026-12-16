package com.rnave.studily.activity;

import com.rnave.studily.activity.ActivityDtos.FriendActivityDto;
import com.rnave.studily.activity.ActivityDtos.LiveSessionDto;
import com.rnave.studily.activity.ActivityDtos.PastSessionDto;
import com.rnave.studily.activity.ActivityRepository.FriendRow;
import com.rnave.studily.activity.ActivityRepository.TaskCounts;
import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.conversation.ws.WsSessionRegistry;
import com.rnave.studily.progress.FlairRepository;
import com.rnave.studily.studysession.StudyBlockStatus;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlock;
import com.rnave.studily.studysession.StudySessionBlockRepository;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.Flairs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.SliceImpl;

import java.lang.reflect.RecordComponent;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ActivityServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-15T12:00:00Z");
    private static final long ME = 1L;

    private ActivityRepository activityRepository;
    private StudySessionRepository sessionRepository;
    private StudySessionBlockRepository blockRepository;
    private WsSessionRegistry wsSessionRegistry;
    private CurrentUser currentUser;
    private ActivityService service;

    @BeforeEach
    void setUp() {
        activityRepository = mock(ActivityRepository.class);
        sessionRepository = mock(StudySessionRepository.class);
        blockRepository = mock(StudySessionBlockRepository.class);
        wsSessionRegistry = mock(WsSessionRegistry.class);
        currentUser = mock(CurrentUser.class);
        FlairRepository flairRepository = mock(FlairRepository.class);
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
        service = new ActivityService(activityRepository, sessionRepository, blockRepository, wsSessionRegistry,
                currentUser, new Flairs(flairRepository, clock, "https://badges.studily.ca/flairs/v1"), clock);
        when(currentUser.id()).thenReturn(ME);
    }

    private static FriendRow row(long id, String name, boolean sessionActive, boolean online, boolean status,
                                 boolean view) {
        return new FriendRow(id, "user" + id, name, null, null, online, status, view, sessionActive);
    }

    private static FriendRow row(long id, String name, boolean sessionActive) {
        return row(id, name, sessionActive, true, true, true);
    }

    private void listing(FriendRow... rows) {
        when(activityRepository.findFriends(ME, NOW)).thenReturn(List.of(rows));
    }

    private void watching(long... ids) {
        for (long id : ids) {
            when(wsSessionRegistry.isWatching(id)).thenReturn(true);
        }
    }

    private FriendActivityDto only() {
        List<FriendActivityDto> result = service.friends();
        assertThat(result).hasSize(1);
        return result.get(0);
    }

    @Test
    void friends_activeSessionIsStudyingEvenWhenOnline() {
        listing(row(2, "Ann", true));
        watching(2);

        FriendActivityDto dto = only();

        assertThat(dto.status()).isEqualTo(ActivityStatus.STUDYING);
        assertThat(dto.sessionViewable()).isTrue();
    }

    @Test
    void friends_noSessionButWatchingIsOnline() {
        listing(row(2, "Ann", false));
        watching(2);

        FriendActivityDto dto = only();

        assertThat(dto.status()).isEqualTo(ActivityStatus.ONLINE);
        assertThat(dto.sessionViewable()).isFalse();
    }

    @Test
    void friends_noSessionAndNotWatchingIsOffline() {
        listing(row(2, "Ann", false));

        assertThat(only().status()).isEqualTo(ActivityStatus.OFFLINE);
    }

    @Test
    void friends_sharingSessionStatusOffFallsBackToOnlineWhenWatching() {
        listing(row(2, "Ann", true, true, false, true));
        watching(2);

        FriendActivityDto dto = only();

        assertThat(dto.status()).isEqualTo(ActivityStatus.ONLINE);
        assertThat(dto.sessionViewable()).isFalse();
    }

    @Test
    void friends_sharingSessionStatusOffAndNotWatchingIsOffline() {
        listing(row(2, "Ann", true, true, false, true));

        assertThat(only().status()).isEqualTo(ActivityStatus.OFFLINE);
    }

    @Test
    void friends_sharingOnlineStatusOffHidesPresenceEvenWhenWatching() {
        listing(row(2, "Ann", false, false, true, true));
        watching(2);

        assertThat(only().status()).isEqualTo(ActivityStatus.OFFLINE);
    }

    @Test
    void friends_sharingOnlineStatusOffDoesNotHideAnActiveSession() {
        listing(row(2, "Ann", true, false, true, true));
        watching(2);

        assertThat(only().status()).isEqualTo(ActivityStatus.STUDYING);
    }

    @Test
    void friends_sharingSessionViewOffStillShowsStudyingButNotViewable() {
        listing(row(2, "Ann", true, true, true, false));

        FriendActivityDto dto = only();

        assertThat(dto.status()).isEqualTo(ActivityStatus.STUDYING);
        assertThat(dto.sessionViewable()).isFalse();
    }

    @Test
    void friends_notViewableWithoutAnActiveSessionEvenIfViewingIsOn() {
        listing(row(2, "Ann", false, true, true, true));
        watching(2);

        assertThat(only().sessionViewable()).isFalse();
    }

    @Test
    void friends_allThreeSettingsOffIsIdenticalToAnIdleOfflineFriend() {
        FriendRow hiddenButBusy = row(2, "Ann", true, false, false, false);
        FriendRow idle = row(2, "Ann", false, true, true, true);

        listing(hiddenButBusy);
        watching(2);
        FriendActivityDto hidden = only();
        listing(idle);
        when(wsSessionRegistry.isWatching(2L)).thenReturn(false);
        FriendActivityDto offline = only();

        assertThat(hidden).isEqualTo(offline);
    }

    @Test
    void friends_sortsStudyingThenOnlineThenOfflineThenName() {
        listing(
                row(2, "zed", false),
                row(3, "Bob", true),
                row(4, "amy", false),
                row(5, "Cara", false),
                row(6, "Dan", true),
                row(7, "eve", false));
        watching(2, 4, 7);

        List<FriendActivityDto> result = service.friends();

        assertThat(result).extracting(FriendActivityDto::userId).containsExactly(3L, 6L, 4L, 7L, 2L, 5L);
        assertThat(result).extracting(FriendActivityDto::status).containsExactly(
                ActivityStatus.STUDYING, ActivityStatus.STUDYING, ActivityStatus.ONLINE, ActivityStatus.ONLINE,
                ActivityStatus.ONLINE, ActivityStatus.OFFLINE);
    }

    @Test
    void friends_sortsByUsernameWhenNameIsBlank() {
        listing(row(2, "Zoe", false), row(3, " ", false), row(4, null, false));

        assertThat(service.friends()).extracting(FriendActivityDto::userId).containsExactly(3L, 4L, 2L);
    }

    @Test
    void friends_queriesOnceForTheWholeListAndNeverPerFriend() {
        listing(row(2, "A", true), row(3, "B", false), row(4, "C", false));

        service.friends();

        verify(activityRepository, times(1)).findFriends(ME, NOW);
        verify(sessionRepository, never()).findFirstByUserIdAndStatusIn(anyLong(), anyCollection());
        verify(activityRepository, never()).countTasks(anyLong());
    }

    @Test
    void friends_emptyWhenRepositoryReturnsNone() {
        listing();

        assertThat(service.friends()).isEmpty();
    }

    @Test
    void liveSession_strangerPendingRequestExFriendSuspendedAndSelfAreAllNotFound() {
        when(activityRepository.findFriend(ME, 9L, NOW)).thenReturn(Optional.empty());
        when(activityRepository.findFriend(ME, ME, NOW)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.liveSession(9L)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.liveSession(ME)).isInstanceOf(NotFoundException.class);
        verify(sessionRepository, never()).findFirstByUserIdAndStatusIn(anyLong(), anyCollection());
    }

    @Test
    void liveSession_friendNotStudyingIsNotFound() {
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", false)));

        assertThatThrownBy(() -> service.liveSession(2L)).isInstanceOf(NotFoundException.class);
        verify(sessionRepository, never()).findFirstByUserIdAndStatusIn(anyLong(), anyCollection());
    }

    @Test
    void liveSession_viewingTurnedOffIsNotFound() {
        when(activityRepository.findFriend(ME, 2L, NOW))
                .thenReturn(Optional.of(row(2, "Ann", true, true, true, false)));

        assertThatThrownBy(() -> service.liveSession(2L)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void liveSession_sessionStatusTurnedOffIsNotFoundEvenWithViewingOn() {
        when(activityRepository.findFriend(ME, 2L, NOW))
                .thenReturn(Optional.of(row(2, "Ann", true, true, false, true)));

        assertThatThrownBy(() -> service.liveSession(2L)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void liveSession_sessionEndedBetweenQueriesIsNotFound() {
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", true)));
        when(sessionRepository.findFirstByUserIdAndStatusIn(anyLong(), anyCollection())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.liveSession(2L)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void liveSession_returnsProgressAndTaskCountsWithoutTaskText() {
        Instant started = NOW.minusSeconds(900);
        StudySession session = new StudySession();
        session.setId(55L);
        session.setMode(StudySessionMode.POMODORO);
        session.setStatus(StudySessionStatus.ACTIVE);
        session.setPlannedBlocks(4);
        session.setBlockMinutes(25);
        session.setBreakMinutes(5);
        session.setCurrentBlock(2);
        session.setStartedAt(started);
        session.setCreditedMinutes(25);
        session.setUserPausedAt(NOW.minusSeconds(60));
        StudySessionBlock block = new StudySessionBlock();
        block.setBlockIndex(1);
        block.setStatus(StudyBlockStatus.CONFIRMED);
        block.setStartedAt(started);
        block.setDueAt(started.plusSeconds(1500));
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", true)));
        when(sessionRepository.findFirstByUserIdAndStatusIn(anyLong(), anyCollection()))
                .thenReturn(Optional.of(session));
        when(blockRepository.findBySessionIdOrderByBlockIndex(55L)).thenReturn(List.of(block));
        when(activityRepository.countTasks(55L)).thenReturn(new TaskCounts(2, 5));

        LiveSessionDto dto = service.liveSession(2L);

        assertThat(dto.userId()).isEqualTo(2L);
        assertThat(dto.username()).isEqualTo("user2");
        assertThat(dto.mode()).isEqualTo(StudySessionMode.POMODORO);
        assertThat(dto.status()).isEqualTo(StudySessionStatus.ACTIVE);
        assertThat(dto.plannedBlocks()).isEqualTo(4);
        assertThat(dto.blockMinutes()).isEqualTo(25);
        assertThat(dto.breakMinutes()).isEqualTo(5);
        assertThat(dto.currentBlock()).isEqualTo(2);
        assertThat(dto.startedAt()).isEqualTo(started);
        assertThat(dto.creditedMinutes()).isEqualTo(25);
        assertThat(dto.tasksDone()).isEqualTo(2);
        assertThat(dto.tasksTotal()).isEqualTo(5);
        assertThat(dto.userPausedAt()).isEqualTo(NOW.minusSeconds(60));
        assertThat(dto.serverNow()).isEqualTo(NOW);
        assertThat(dto.blocks()).hasSize(1);
        assertThat(dto.blocks().get(0).index()).isEqualTo(1);
        assertThat(dto.blocks().get(0).status()).isEqualTo(StudyBlockStatus.CONFIRMED);
        assertThat(Arrays.stream(LiveSessionDto.class.getRecordComponents()).map(RecordComponent::getName))
                .noneMatch(n -> n.toLowerCase().contains("text") || n.equals("tasks"));
    }

    @Test
    void liveSession_usesTheFriendIdNotTheCallerForTheSessionLookup() {
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", true)));
        when(sessionRepository.findFirstByUserIdAndStatusIn(anyLong(), anyCollection())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.liveSession(2L)).isInstanceOf(NotFoundException.class);

        verify(sessionRepository).findFirstByUserIdAndStatusIn(2L, List.of(StudySessionStatus.ACTIVE));
        verify(sessionRepository, never()).findFirstByUserIdAndStatusIn(ME, List.of(StudySessionStatus.ACTIVE));
        verify(blockRepository, never()).findBySessionIdOrderByBlockIndex(any());
    }

    private static StudySession finished(long id, int minutes) {
        StudySession session = new StudySession();
        session.setId(id);
        session.setMode(StudySessionMode.POMODORO);
        session.setStatus(StudySessionStatus.COMPLETED);
        session.setStartedAt(NOW.minusSeconds(id * 3600));
        session.setCreditedMinutes(minutes);
        return session;
    }

    @Test
    void pastSessions_friendSeesFinishedSessionsWithCountedTimeAndNothingPrivate() {
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", false)));
        when(sessionRepository.findByUserIdAndStatusInAndCreditedMinutesGreaterThanOrderByStartedAtDescIdDesc(
                2L, Set.of(StudySessionStatus.COMPLETED, StudySessionStatus.ENDED, StudySessionStatus.EXPIRED), 0,
                PageRequest.of(0, 5)))
                .thenReturn(new SliceImpl<>(List.of(finished(1, 50), finished(2, 25)), PageRequest.of(0, 5), true));

        PageResponse<PastSessionDto> page = service.pastSessions(2L, 0, 5);

        assertThat(page.hasMore()).isTrue();
        assertThat(page.items()).extracting(PastSessionDto::creditedMinutes).containsExactly(50, 25);
        assertThat(Arrays.stream(PastSessionDto.class.getRecordComponents()).map(RecordComponent::getName))
                .containsExactlyInAnyOrder("id", "mode", "startedAt", "creditedMinutes");
    }

    @Test
    void pastSessions_strangerAndSelfAreNotFound() {
        when(activityRepository.findFriend(anyLong(), anyLong(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.pastSessions(9L, 0, 5)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.pastSessions(ME, 0, 5)).isInstanceOf(NotFoundException.class);
        verifyNoInteractions(sessionRepository);
    }

    @Test
    void pastSessions_eitherSharingSettingOffLooksLikeNoSessions() {
        when(activityRepository.findFriend(ME, 2L, NOW))
                .thenReturn(Optional.of(row(2, "Ann", false, true, true, false)));
        when(activityRepository.findFriend(ME, 3L, NOW))
                .thenReturn(Optional.of(row(3, "Bob", false, true, false, true)));

        assertThat(service.pastSessions(2L, 0, 5)).isEqualTo(new PageResponse<>(List.of(), false));
        assertThat(service.pastSessions(3L, 0, 5)).isEqualTo(new PageResponse<>(List.of(), false));
        verifyNoInteractions(sessionRepository);
    }

    @Test
    void pastSessions_clampsThePageAndSize() {
        when(activityRepository.findFriend(ME, 2L, NOW)).thenReturn(Optional.of(row(2, "Ann", false)));
        when(sessionRepository.findByUserIdAndStatusInAndCreditedMinutesGreaterThanOrderByStartedAtDescIdDesc(
                anyLong(), anyCollection(), anyInt(), any())).thenReturn(new SliceImpl<>(List.of()));

        service.pastSessions(2L, -4, 5000);

        verify(sessionRepository).findByUserIdAndStatusInAndCreditedMinutesGreaterThanOrderByStartedAtDescIdDesc(
                eq(2L), anyCollection(), eq(0), eq(PageRequest.of(0, 50)));
    }
}
