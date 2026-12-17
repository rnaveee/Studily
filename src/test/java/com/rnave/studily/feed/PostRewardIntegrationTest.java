package com.rnave.studily.feed;

import com.rnave.studily.feed.FeedDtos.CreatedPostDto;
import com.rnave.studily.progress.BadgeService;
import com.rnave.studily.progress.ChestSource;
import com.rnave.studily.progress.ChestTier;
import com.rnave.studily.progress.FlairService;
import com.rnave.studily.progress.PostRewardService;
import com.rnave.studily.progress.ProgressDtos.BadgeDto;
import com.rnave.studily.progress.ProgressDtos.ChestDto;
import com.rnave.studily.progress.ProgressDtos.FlairDto;
import com.rnave.studily.progress.ProgressDtos.PostRewardDto;
import com.rnave.studily.progress.ProgressDtos.PostingProgressDto;
import com.rnave.studily.progress.ProgressService;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

class PostRewardIntegrationTest extends FeedIntegrationTest {

    @Autowired
    PostRewardService postRewards;

    @Autowired
    ProgressService progressService;

    @Autowired
    BadgeService badgeService;

    @Autowired
    FlairService flairService;

    private CreatedPostDto post(User user, StudySession session) {
        as(user);
        return feed.create(session.getId(), FeedPostVisibility.FRIENDS, null, null, photo());
    }

    private PostRewardDto postNewSession(User user) {
        return post(user, endedSession(user, 30)).reward();
    }

    private List<PostRewardDto> postOnDays(User user, int days) {
        List<PostRewardDto> rewards = new ArrayList<>();
        for (int i = 0; i < days; i++) {
            clock.set(T0.plus(Duration.ofDays(i)));
            rewards.add(postNewSession(user));
        }
        return rewards;
    }

    private PostingProgressDto progressOf(User user) {
        as(user);
        return postRewards.mine();
    }

    private long xpOf(User user) {
        return progressService.current(user.getId()).getXp();
    }

    @Test
    void sevenDaysGiveRisingXpThreeChestsAndTheFlair() {
        User author = newUser("author");

        List<PostRewardDto> rewards = postOnDays(author, 7);

        assertThat(rewards).extracting(PostRewardDto::day).containsExactly(1, 2, 3, 4, 5, 6, 7);
        assertThat(rewards).extracting(PostRewardDto::xp).containsExactly(50, 75, 100, 125, 150, 175, 200);
        assertThat(xpOf(author)).isEqualTo(875);
        assertThat(rewards).extracting(r -> r.delta().chests().stream()
                        .filter(c -> c.source() == ChestSource.POST).map(ChestDto::tier).toList())
                .containsExactly(List.of(ChestTier.SILVER), List.of(), List.of(ChestTier.GOLD), List.of(), List.of(),
                        List.of(ChestTier.DIAMOND), List.of());
        assertThat(rewards.get(5).delta().newFlairs()).isEmpty();
        assertThat(rewards.get(6).delta().newFlairs()).extracting(FlairDto::code).containsExactly("ring_flash");
        as(author);
        assertThat(flairService.mine()).filteredOn(f -> f.code().equals("ring_flash"))
                .singleElement().extracting(FlairDto::owned).isEqualTo(true);
    }

    @Test
    void theEighthDayCountsButGivesNoXpChestOrFlair() {
        User author = newUser("author");

        PostRewardDto eighth = postOnDays(author, 8).get(7);

        assertThat(eighth.day()).isEqualTo(8);
        assertThat(eighth.xp()).isZero();
        assertThat(eighth.delta().chests()).isEmpty();
        assertThat(eighth.delta().newFlairs()).isEmpty();
        assertThat(xpOf(author)).isEqualTo(875);
    }

    @Test
    void daysDoNotHaveToBeInARow() {
        User author = newUser("author");
        postNewSession(author);

        clock.set(T0.plus(Duration.ofDays(40)));
        PostRewardDto second = postNewSession(author);

        assertThat(second.day()).isEqualTo(2);
        assertThat(second.xp()).isEqualTo(75);
    }

    @Test
    void aSecondPostTheSameDayEarnsNothing() {
        User author = newUser("author");
        postNewSession(author);

        assertThat(postNewSession(author)).isNull();

        assertThat(xpOf(author)).isEqualTo(50);
        assertThat(progressOf(author).daysPosted()).isEqualTo(1);
    }

    @Test
    void deletingAPostKeepsTheDayAndPostingThatSessionAgainEarnsNothing() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        CreatedPostDto first = post(author, session);
        feed.delete(first.post().id());
        assertThat(progressOf(author).daysPosted()).isEqualTo(1);

        clock.set(T0.plus(Duration.ofDays(1)));

        assertThat(post(author, session).reward()).isNull();
        assertThat(progressOf(author).daysPosted()).isEqualTo(1);
        assertThat(postNewSession(author).day()).isEqualTo(2);
    }

    @Test
    void postsMadeAtTheSameMomentCountAsOneDay() throws Exception {
        User author = newUser("author");
        List<StudySession> sessions = List.of(endedSession(author, 30), endedSession(author, 30),
                endedSession(author, 30));
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(sessions.size());
        try {
            List<Future<CreatedPostDto>> attempts = new ArrayList<>();
            for (StudySession session : sessions) {
                attempts.add(pool.submit(() -> {
                    go.await();
                    return post(author, session);
                }));
            }
            go.countDown();
            List<PostRewardDto> rewards = new ArrayList<>();
            for (Future<CreatedPostDto> attempt : attempts) {
                rewards.add(attempt.get(30, TimeUnit.SECONDS).reward());
            }

            assertThat(rewards).filteredOn(Objects::nonNull).singleElement()
                    .extracting(PostRewardDto::day).isEqualTo(1);
            assertThat(posts.count()).isEqualTo(3);
            assertThat(xpOf(author)).isEqualTo(50);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void aNewDayStartsAtMidnightWhereTheUserIs() {
        User author = newUser("author");
        author.setTimezone("America/Toronto");
        userRepository.save(author);

        clock.set(Instant.parse("2026-12-16T04:30:00Z"));
        assertThat(postNewSession(author).day()).isEqualTo(1);
        clock.set(Instant.parse("2026-12-16T04:59:00Z"));
        assertThat(postNewSession(author)).isNull();
        assertThat(progressOf(author).postedToday()).isTrue();

        clock.set(Instant.parse("2026-12-16T05:01:00Z"));
        assertThat(progressOf(author).postedToday()).isFalse();
        assertThat(postNewSession(author).day()).isEqualTo(2);
    }

    @Test
    void cameraBadgesUnlockEveryFiveDays() {
        User author = newUser("author");

        List<PostRewardDto> rewards = postOnDays(author, 30);

        for (PostRewardDto reward : rewards) {
            List<String> codes = reward.delta().newBadges().stream().map(BadgeDto::code)
                    .filter(code -> code.startsWith("posts_")).toList();
            if (reward.day() == 1) {
                assertThat(codes).containsExactly("posts_0");
            } else if (reward.day() % 5 == 0) {
                assertThat(codes).containsExactly("posts_" + reward.day());
            } else {
                assertThat(codes).isEmpty();
            }
        }
    }

    @Test
    void theCameraBadgeForZeroDaysIsThereFromTheStart() {
        User newcomer = newUser("newcomer");

        assertThat(badgeService.evaluate(newcomer.getId())).extracting(BadgeDto::code)
                .contains("posts_0").doesNotContain("posts_5");
    }

    @Test
    void progressStartsEmptyAndBelongsToOneUser() {
        User author = newUser("author");
        User friend = friendOf(author);
        postNewSession(author);

        PostingProgressDto mine = progressOf(author);
        assertThat(mine.daysPosted()).isEqualTo(1);
        assertThat(mine.postedToday()).isTrue();
        assertThat(mine.rewards()).hasSize(7);
        PostingProgressDto theirs = progressOf(friend);
        assertThat(theirs.daysPosted()).isZero();
        assertThat(theirs.postedToday()).isFalse();
    }

    @Test
    void aFlairForPostingCannotBeBoughtOrDroppedFromAChest() {
        User author = newUser("author");

        assertThat(flairService.unownedLootable(author.getId())).noneMatch(f -> f.getCode().equals("ring_flash"));
    }
}
