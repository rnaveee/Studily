package com.rnave.studily.activity;

import com.rnave.studily.activity.ActivityDtos.FriendActivityDto;
import com.rnave.studily.activity.ActivityDtos.LiveBlockDto;
import com.rnave.studily.activity.ActivityDtos.LiveSessionDto;
import com.rnave.studily.activity.ActivityRepository.FriendRow;
import com.rnave.studily.activity.ActivityRepository.TaskCounts;
import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.conversation.ws.WsSessionRegistry;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlockRepository;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.AvatarUrls;
import com.rnave.studily.user.Flairs;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
public class ActivityService {

    private static final Comparator<FriendActivityDto> LISTING = Comparator
            .comparing(FriendActivityDto::status)
            .thenComparing(ActivityService::displayName, String.CASE_INSENSITIVE_ORDER)
            .thenComparing(FriendActivityDto::userId);

    private final ActivityRepository activityRepository;
    private final StudySessionRepository sessionRepository;
    private final StudySessionBlockRepository blockRepository;
    private final WsSessionRegistry wsSessionRegistry;
    private final CurrentUser currentUser;
    private final Flairs flairs;
    private final Clock clock;

    public ActivityService(ActivityRepository activityRepository, StudySessionRepository sessionRepository,
                           StudySessionBlockRepository blockRepository, WsSessionRegistry wsSessionRegistry,
                           CurrentUser currentUser, Flairs flairs, Clock clock) {
        this.activityRepository = activityRepository;
        this.sessionRepository = sessionRepository;
        this.blockRepository = blockRepository;
        this.wsSessionRegistry = wsSessionRegistry;
        this.currentUser = currentUser;
        this.flairs = flairs;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<FriendActivityDto> friends() {
        return activityRepository.findFriends(currentUser.id(), clock.instant()).stream()
                .map(this::toDto)
                .sorted(LISTING)
                .toList();
    }

    @Transactional(readOnly = true)
    public LiveSessionDto liveSession(Long friendId) {
        Instant now = clock.instant();
        FriendRow friend = activityRepository.findFriend(currentUser.id(), friendId, now)
                .filter(ActivityService::isSessionViewable)
                .orElseThrow(ActivityService::sessionNotFound);
        StudySession session = sessionRepository
                .findFirstByUserIdAndStatusIn(friendId, List.of(StudySessionStatus.ACTIVE))
                .orElseThrow(ActivityService::sessionNotFound);
        List<LiveBlockDto> blocks = blockRepository.findBySessionIdOrderByBlockIndex(session.getId()).stream()
                .map(LiveBlockDto::from)
                .toList();
        TaskCounts tasks = activityRepository.countTasks(session.getId());
        return new LiveSessionDto(
                friend.userId(), friend.username(), friend.name(),
                AvatarUrls.of(friend.userId(), friend.avatarKey()), flairs.refOf(friend.flairCode()),
                session.getMode(), session.getStatus(), session.getPlannedBlocks(), session.getBlockMinutes(),
                session.getBreakMinutes(), session.getCurrentBlock(), session.getStartedAt(), blocks,
                session.getCreditedMinutes(), tasks.done(), tasks.total(), session.getUserPausedAt(), now);
    }

    private FriendActivityDto toDto(FriendRow friend) {
        return new FriendActivityDto(
                friend.userId(), friend.username(), friend.name(),
                AvatarUrls.of(friend.userId(), friend.avatarKey()), flairs.refOf(friend.flairCode()),
                statusOf(friend), isSessionViewable(friend));
    }

    private ActivityStatus statusOf(FriendRow friend) {
        if (isStudying(friend)) {
            return ActivityStatus.STUDYING;
        }
        if (friend.shareOnlineStatus() && wsSessionRegistry.isWatching(friend.userId())) {
            return ActivityStatus.ONLINE;
        }
        return ActivityStatus.OFFLINE;
    }

    private static boolean isStudying(FriendRow friend) {
        return friend.sessionActive() && friend.shareSessionStatus();
    }

    private static boolean isSessionViewable(FriendRow friend) {
        return isStudying(friend) && friend.shareSessionView();
    }

    private static String displayName(FriendActivityDto friend) {
        return friend.name() == null || friend.name().isBlank() ? friend.username() : friend.name();
    }

    private static NotFoundException sessionNotFound() {
        return new NotFoundException("Study session not found");
    }
}
