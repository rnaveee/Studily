package com.rnave.studily.progress;

import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.progress.ProgressDtos.PostDayRewardDto;
import com.rnave.studily.progress.ProgressDtos.PostRewardDto;
import com.rnave.studily.progress.ProgressDtos.PostingProgressDto;
import com.rnave.studily.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

@Service
public class PostRewardService {

    static final String FLAIR = "ring_flash";
    static final List<PostDayRewardDto> REWARDS = List.of(
            new PostDayRewardDto(1, 50, ChestTier.SILVER, null),
            new PostDayRewardDto(2, 75, null, null),
            new PostDayRewardDto(3, 100, ChestTier.GOLD, null),
            new PostDayRewardDto(4, 125, null, null),
            new PostDayRewardDto(5, 150, null, null),
            new PostDayRewardDto(6, 175, ChestTier.DIAMOND, null),
            new PostDayRewardDto(7, 200, null, FLAIR));

    private final PostDayRepository postDays;
    private final ProgressService progressService;
    private final FlairService flairService;
    private final CurrentUser currentUser;
    private final Clock clock;

    public PostRewardService(PostDayRepository postDays, ProgressService progressService, FlairService flairService,
                             CurrentUser currentUser, Clock clock) {
        this.postDays = postDays;
        this.progressService = progressService;
        this.flairService = flairService;
        this.currentUser = currentUser;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PostingProgressDto mine() {
        User user = currentUser.entity();
        ZoneId zone = progressService.readProgressZone(progressService.current(user.getId()), user);
        return new PostingProgressDto(postDays.countByUserId(user.getId()),
                postDays.existsByUserIdAndLocalDate(user.getId(), today(zone)), REWARDS);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<PostRewardDto> recordPost(User user, Long sessionId) {
        Long userId = user.getId();
        ProgressDeltaBuilder delta = progressService.begin(userId);
        LocalDate today = today(progressService.progressZone(delta.progress(), user));
        if (postDays.existsByUserIdAndLocalDate(userId, today) || postDays.existsBySessionId(sessionId)) {
            return Optional.empty();
        }
        int day = postDays.countByUserId(userId) + 1;
        PostDay postDay = new PostDay();
        postDay.setUserId(userId);
        postDay.setLocalDate(today);
        postDay.setDayNumber(day);
        postDay.setSessionId(sessionId);
        postDay.setCreatedAt(clock.instant());
        postDays.save(postDay);

        int xp = 0;
        if (day <= REWARDS.size()) {
            PostDayRewardDto reward = REWARDS.get(day - 1);
            String ref = "post-day:" + day;
            xp = progressService.grantXp(delta, XpSource.POST, reward.xp(), "post:" + userId + ":" + day, sessionId);
            if (reward.chest() != null) {
                progressService.grantChest(delta, ChestSource.POST, ref, today, reward.chest());
            }
            if (reward.flairCode() != null) {
                flairService.grantIfMissing(userId, reward.flairCode()).ifPresent(delta::addFlair);
            }
        }
        return Optional.of(new PostRewardDto(day, xp, progressService.finish(delta)));
    }

    private LocalDate today(ZoneId zone) {
        return clock.instant().atZone(zone).toLocalDate();
    }
}
