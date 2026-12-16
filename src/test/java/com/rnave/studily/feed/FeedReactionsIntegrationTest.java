package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.config.TooManyRequestsException;
import com.rnave.studily.feed.FeedDtos.FeedCommentDto;
import com.rnave.studily.feed.FeedDtos.FeedLikeDto;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.notification.NotificationPrefs;
import com.rnave.studily.notification.NotificationPrefsService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedReactionsIntegrationTest extends FeedIntegrationTest {

    @Autowired
    NotificationPrefsService prefsService;

    private int notifications(User user, String type) {
        return jdbc.queryForObject("SELECT count(*) FROM notifications WHERE user_id = ? AND type = ?",
                Integer.class, user.getId(), type);
    }

    private void socialFeed(User user, boolean on) {
        NotificationPrefs prefs = prefsService.prefsFor(user.getId());
        prefs.setSocialFeed(on);
        prefsService.update(user.getId(), prefs);
    }

    @Test
    void likingTwiceCountsOnceAndUnlikingATwiceOrNeverLikedPostIsHarmless() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);

        assertThat(reactions.unlike(post.id())).isEqualTo(new FeedLikeDto(0, false));
        assertThat(reactions.like(post.id())).isEqualTo(new FeedLikeDto(1, true));
        assertThat(reactions.like(post.id())).isEqualTo(new FeedLikeDto(1, true));
        assertThat(likes.count()).isEqualTo(1);
        assertThat(reactions.unlike(post.id())).isEqualTo(new FeedLikeDto(0, false));
        assertThat(reactions.unlike(post.id())).isEqualTo(new FeedLikeDto(0, false));
        assertThat(likes.count()).isZero();
    }

    @Test
    void likeCountsAreSharedButTheLikedFlagIsPerViewer() {
        User author = newUser("author");
        User a = friendOf(author);
        User b = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(a);
        reactions.like(post.id());
        as(b);

        FeedLikeDto seenByB = reactions.like(post.id());

        assertThat(seenByB).isEqualTo(new FeedLikeDto(2, true));
        as(author);
        assertThat(feed.get(post.id()).liked()).isFalse();
        assertThat(feed.get(post.id()).likeCount()).isEqualTo(2);
        as(a);
        assertThat(feed.get(post.id()).liked()).isTrue();
    }

    @Test
    void twoSimultaneousLikesByOneUserMakeOneLikeAndOneNotification() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<FeedLikeDto>> attempts = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                attempts.add(pool.submit(() -> {
                    as(friend);
                    go.await();
                    return reactions.like(post.id());
                }));
            }
            go.countDown();
            for (Future<FeedLikeDto> attempt : attempts) {
                assertThat(attempt.get(30, TimeUnit.SECONDS).liked()).isTrue();
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(likes.count()).isEqualTo(1);
        assertThat(notifications(author, "POST_LIKE")).isEqualTo(1);
    }

    @Test
    void aLikeNotifiesThePostsAuthorWithTheLikersNameAndALinkToThePost() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);

        as(friend);
        reactions.like(post.id());

        var notification = notificationRepository.findAll().stream()
                .filter(n -> n.getUser().getId().equals(author.getId())).findFirst().orElseThrow();
        assertThat(notification.getTitle()).isEqualTo(friend.getName() + " liked your post");
        assertThat(notification.getUrl()).isEqualTo("/social?post=" + post.id());
        assertThat(notification.getRelatedItemId()).isEqualTo(post.id());
        assertThat(notifications(friend, "POST_LIKE")).isZero();
    }

    @Test
    void likingYourOwnPostNotifiesNobody() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);

        as(author);
        reactions.like(post.id());
        reactions.comment(post.id(), "my own post");

        assertThat(notificationCount(author)).isZero();
    }

    @Test
    void unlikingAndLikingAgainDoesNotNotifyTwice() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);

        reactions.like(post.id());
        reactions.unlike(post.id());
        reactions.like(post.id());
        reactions.unlike(post.id());
        reactions.like(post.id());

        assertThat(notifications(author, "POST_LIKE")).isEqualTo(1);
        assertThat(likes.count()).isEqualTo(1);
    }

    @Test
    void eachFriendsLikeNotifiesOnce() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        for (int i = 0; i < 3; i++) {
            as(friendOf(author));
            reactions.like(post.id());
        }

        assertThat(notifications(author, "POST_LIKE")).isEqualTo(3);
    }

    @Test
    void withTheSettingOffLikesAndCommentsStillWorkButNobodyIsNotified() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        socialFeed(author, false);

        as(friend);
        assertThat(reactions.like(post.id()).likeCount()).isEqualTo(1);
        reactions.comment(post.id(), "hello");

        assertThat(notificationCount(author)).isZero();
        assertThat(webPushDelivered()).isZero();
        socialFeed(author, true);
        as(friend);
        reactions.comment(post.id(), "again");
        assertThat(notifications(author, "POST_COMMENT")).isEqualTo(1);
    }

    @Test
    void theSettingOnlyAffectsThePostsAuthorNotTheOneWhoLikes() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        socialFeed(friend, false);

        as(friend);
        reactions.like(post.id());

        assertThat(notifications(author, "POST_LIKE")).isEqualTo(1);
    }

    @Test
    void turningOffOtherNotificationKindsDoesNotSilenceTheFeed() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        NotificationPrefs prefs = prefsService.prefsFor(author.getId());
        prefs.setMessages(false);
        prefs.setClassReminders(false);
        prefs.setEventDayOf(false);
        prefs.setItemWeekAhead(false);
        prefs.setExamDayOf(false);
        prefs.setExamCountdown(false);
        prefsService.update(author.getId(), prefs);

        as(friend);
        reactions.like(post.id());

        assertThat(notifications(author, "POST_LIKE")).isEqualTo(1);
    }

    @Test
    void aCommentNotifiesTheAuthorOncePerCommentWithAShortPreview() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);

        reactions.comment(post.id(), "x".repeat(300));
        reactions.comment(post.id(), "second");

        assertThat(notifications(author, "POST_COMMENT")).isEqualTo(2);
        var previews = notificationRepository.findAll().stream()
                .filter(n -> n.getUser().getId().equals(author.getId()))
                .map(n -> n.getMessage()).toList();
        assertThat(previews).anyMatch(m -> m.length() == 140 && m.endsWith("..."));
        assertThat(previews).contains("second");
    }

    @Test
    void deletingACommentRemovesItsNotification() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);
        FeedCommentDto comment = reactions.comment(post.id(), "oops");
        assertThat(notifications(author, "POST_COMMENT")).isEqualTo(1);

        reactions.deleteComment(post.id(), comment.id());

        assertThat(notifications(author, "POST_COMMENT")).isZero();
    }

    @Test
    void deletingAPostRemovesItsLikeAndCommentNotifications() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        FeedPostDto other = postPhoto(author);
        as(friend);
        reactions.like(post.id());
        reactions.comment(post.id(), "hi");
        reactions.like(other.id());

        as(author);
        feed.delete(post.id());

        assertThat(notifications(author, "POST_LIKE")).isEqualTo(1);
        assertThat(notifications(author, "POST_COMMENT")).isZero();
        assertThat(likes.count()).isEqualTo(1);
        assertThat(comments.count()).isZero();
    }

    @Test
    void commentsAreTrimmedAndOrderedNewestFirstWithCursorPaging() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);
        assertThat(reactions.comment(post.id(), "  padded  ").content()).isEqualTo("padded");
        for (int i = 2; i <= 5; i++) {
            reactions.comment(post.id(), "c" + i);
        }

        PageResponse<FeedCommentDto> first = reactions.comments(post.id(), null, 2);
        PageResponse<FeedCommentDto> second = reactions.comments(post.id(), first.items().get(1).id(), 2);
        PageResponse<FeedCommentDto> third = reactions.comments(post.id(), second.items().get(1).id(), 2);

        assertThat(first.items()).extracting(FeedCommentDto::content).containsExactly("c5", "c4");
        assertThat(first.hasMore()).isTrue();
        assertThat(second.items()).extracting(FeedCommentDto::content).containsExactly("c3", "c2");
        assertThat(second.hasMore()).isTrue();
        assertThat(third.items()).extracting(FeedCommentDto::content).containsExactly("padded");
        assertThat(third.hasMore()).isFalse();
    }

    @Test
    void commentPageSizeIsClamped() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        as(author);
        for (int i = 0; i < FeedReactionService.MAX_COMMENT_PAGE + 3; i++) {
            jdbc.update("INSERT INTO feed_comments (post_id, user_id, content) VALUES (?, ?, 'c')",
                    post.id(), author.getId());
        }

        assertThat(reactions.comments(post.id(), null, 10_000).items()).hasSize(FeedReactionService.MAX_COMMENT_PAGE);
        assertThat(reactions.comments(post.id(), null, 0).items()).hasSize(1);
        assertThat(reactions.comments(post.id(), null, -5).items()).hasSize(1);
    }

    @Test
    void aCommentCanBeFiveHundredCharactersWhenStoredAndCountsShowOnThePost() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);

        reactions.comment(post.id(), "y".repeat(500));
        reactions.comment(post.id(), "short");

        as(author);
        assertThat(feed.get(post.id()).commentCount()).isEqualTo(2);
        assertThat(feed.page(null, null, 12).items().get(0).commentCount()).isEqualTo(2);
    }

    @Test
    void elevenCommentsInAMinuteHitTheRateLimitAcrossPostsAndNothingIsSaved() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto a = postPhoto(author);
        FeedPostDto b = postPhoto(author);
        as(friend);
        for (int i = 0; i < FeedReactionService.COMMENTS_PER_MINUTE; i++) {
            reactions.comment(i % 2 == 0 ? a.id() : b.id(), "c" + i);
        }

        assertThatThrownBy(() -> reactions.comment(a.id(), "one too many")).isInstanceOf(TooManyRequestsException.class);

        assertThat(comments.count()).isEqualTo(FeedReactionService.COMMENTS_PER_MINUTE);
        assertThat(notifications(author, "POST_COMMENT")).isEqualTo(FeedReactionService.COMMENTS_PER_MINUTE);
        User other = friendOf(author);
        as(other);
        assertThat(reactions.comment(a.id(), "fine").content()).isEqualTo("fine");
    }

    @Test
    void aRefusedCommentOnAnInvisiblePostDoesNotSpendTheRateLimit() {
        User author = newUser("author");
        User stranger = newUser("stranger");
        FeedPostDto hidden = postPhoto(author);
        FeedPostDto mine = postPhoto(stranger);
        as(stranger);
        for (int i = 0; i < FeedReactionService.COMMENTS_PER_MINUTE + 5; i++) {
            assertThatThrownBy(() -> reactions.comment(hidden.id(), "nope")).isInstanceOf(NotFoundException.class);
        }

        assertThat(reactions.comment(mine.id(), "ok").content()).isEqualTo("ok");
    }

    @Test
    void aCommentCanBeDeletedByItsAuthorAndByThePostsAuthorOnly() {
        User author = newUser("author");
        User commenter = friendOf(author);
        User bystander = friendOf(author);
        User stranger = newUser("stranger");
        FeedPostDto post = postPhoto(author);
        as(commenter);
        Long byCommenter = reactions.comment(post.id(), "one").id();
        Long second = reactions.comment(post.id(), "two").id();
        Long third = reactions.comment(post.id(), "three").id();

        as(bystander);
        assertThatThrownBy(() -> reactions.deleteComment(post.id(), byCommenter)).isInstanceOf(NotFoundException.class);
        as(stranger);
        assertThatThrownBy(() -> reactions.deleteComment(post.id(), byCommenter)).isInstanceOf(NotFoundException.class);
        assertThat(comments.count()).isEqualTo(3);

        as(commenter);
        reactions.deleteComment(post.id(), byCommenter);
        as(author);
        reactions.deleteComment(post.id(), second);
        assertThat(comments.findAll()).extracting(FeedComment::getId).containsExactly(third);
    }

    @Test
    void whoCanDeleteIsReportedOnEachComment() {
        User author = newUser("author");
        User commenter = friendOf(author);
        User viewer = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(commenter);
        reactions.comment(post.id(), "hello");

        as(viewer);
        FeedCommentDto seenByViewer = reactions.comments(post.id(), null, 20).items().get(0);
        as(commenter);
        FeedCommentDto seenByCommenter = reactions.comments(post.id(), null, 20).items().get(0);
        as(author);
        FeedCommentDto seenByAuthor = reactions.comments(post.id(), null, 20).items().get(0);

        assertThat(seenByViewer.canDelete()).isFalse();
        assertThat(seenByViewer.mine()).isFalse();
        assertThat(seenByCommenter.canDelete()).isTrue();
        assertThat(seenByCommenter.mine()).isTrue();
        assertThat(seenByAuthor.canDelete()).isTrue();
        assertThat(seenByAuthor.mine()).isFalse();
    }

    @Test
    void aCommentIdFromAnotherPostCannotBeDeletedThroughThisPost() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto mine = postPhoto(author);
        FeedPostDto other = postPhoto(author);
        as(friend);
        Long commentOnOther = reactions.comment(other.id(), "here").id();

        as(author);
        assertThatThrownBy(() -> reactions.deleteComment(mine.id(), commentOnOther)).isInstanceOf(NotFoundException.class);
        assertThat(comments.count()).isEqualTo(1);
    }

    @Test
    void aPostAuthorCannotDeleteCommentsOnSomeoneElsesPost() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto friendsPost = postPhoto(friend);
        as(friend);
        Long id = reactions.comment(friendsPost.id(), "mine").id();

        as(author);
        assertThatThrownBy(() -> reactions.deleteComment(friendsPost.id(), id)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void deletingAPostTakesItsLikesAndCommentsWithIt() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);
        reactions.like(post.id());
        reactions.comment(post.id(), "bye");

        as(author);
        feed.delete(post.id());

        assertThat(likes.count()).isZero();
        assertThat(comments.count()).isZero();
    }

    private int webPushDelivered() {
        return org.mockito.Mockito.mockingDetails(webPushSender).getInvocations().size();
    }
}
