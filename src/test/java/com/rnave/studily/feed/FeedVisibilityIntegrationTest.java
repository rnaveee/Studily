package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestStatus;
import com.rnave.studily.moderation.ReportController.CreateReportRequest;
import com.rnave.studily.moderation.ReportKind;
import com.rnave.studily.moderation.ReportReason;
import com.rnave.studily.moderation.ReportService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedVisibilityIntegrationTest extends FeedIntegrationTest {

    @Autowired
    ReportService reportService;

    private void assertEverythingRefused(User viewer, Long postId) {
        as(viewer);
        assertThatThrownBy(() -> feed.get(postId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(postId, FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(postId, FeedMediaKind.POSTER)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(postId, FeedMediaKind.PHOTO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(postId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.unlike(postId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comments(postId, null, 20)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comment(postId, "hello")).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reportService.create(
                new CreateReportRequest(ReportKind.POST, null, null, postId, null, ReportReason.SPAM, null)))
                .isInstanceOf(NotFoundException.class);
        assertThat(feed.page(null, null, 24).items()).extracting(FeedPostDto::id).doesNotContain(postId);
        assertThat(likes.count()).isZero();
        assertThat(comments.count()).isZero();
        assertThat(notificationCount(userRepository.findById(posts.findById(postId).orElseThrow().getUserId())
                .orElseThrow())).isZero();
    }

    @Test
    void authorSeesEverythingOnOwnPost() {
        User author = newUser("author");
        FeedPostDto video = postVideo(author);

        as(author);
        assertThat(feed.get(video.id()).mine()).isTrue();
        assertThat(feed.media(video.id(), FeedMediaKind.VIDEO).contentType()).isEqualTo("video/mp4");
        assertThat(feed.media(video.id(), FeedMediaKind.POSTER).contentType()).isEqualTo("image/jpeg");
        assertThat(feed.page(null, null, 12).items()).extracting(FeedPostDto::id).containsExactly(video.id());
        assertThat(reactions.like(video.id()).liked()).isTrue();
        assertThat(reactions.comment(video.id(), "mine").canDelete()).isTrue();
    }

    @Test
    void aCurrentFriendSeesTheWholePostAndCanReact() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        as(friend);
        assertThat(feed.get(post.id()).user().id()).isEqualTo(author.getId());
        assertThat(feed.media(post.id(), FeedMediaKind.VIDEO).bytes()).isEqualTo(mp4().length);
        assertThat(feed.media(post.id(), FeedMediaKind.POSTER).key()).startsWith("feed/" + author.getId() + "/");
        assertThat(feed.page(null, null, 12).items()).extracting(FeedPostDto::id).containsExactly(post.id());
        assertThat(reactions.like(post.id()).likeCount()).isEqualTo(1);
        assertThat(reactions.comment(post.id(), "nice").content()).isEqualTo("nice");
        assertThat(reactions.comments(post.id(), null, 20).items()).hasSize(1);
    }

    @Test
    void aFriendWhoRequestedTheFriendshipInEitherDirectionSeesIt() {
        User author = newUser("author");
        User requestedByAuthor = newUser("by-author");
        User requestedByThem = newUser("by-them");
        befriend(author, requestedByAuthor);
        befriend(requestedByThem, author);
        FeedPostDto post = postPhoto(author);

        as(requestedByAuthor);
        assertThatCode(() -> feed.get(post.id())).doesNotThrowAnyException();
        as(requestedByThem);
        assertThatCode(() -> feed.get(post.id())).doesNotThrowAnyException();
    }

    @Test
    void aStrangerGetsNotFoundOnEveryRead() {
        User author = newUser("author");
        FeedPostDto post = postVideo(author);

        assertEverythingRefused(newUser("stranger"), post.id());
    }

    @Test
    void aPendingRequestInEitherDirectionIsNotFriendship() {
        User author = newUser("author");
        User sentByThem = newUser("sent");
        User sentByAuthor = newUser("received");
        request(sentByThem, author, FriendRequestStatus.PENDING);
        request(author, sentByAuthor, FriendRequestStatus.PENDING);
        FeedPostDto post = postVideo(author);

        assertEverythingRefused(sentByThem, post.id());
        assertEverythingRefused(sentByAuthor, post.id());
    }

    @Test
    void aDeclinedOrRejectedRequestIsNotFriendship() {
        User author = newUser("author");
        User other = newUser("other");
        for (FriendRequestStatus status : FriendRequestStatus.values()) {
            if (status != FriendRequestStatus.ACCEPTED) {
                request(other, author, status);
            }
        }
        FeedPostDto post = postVideo(author);

        assertEverythingRefused(other, post.id());
    }

    @Test
    void anExFriendLosesAccessAtOnceIncludingToTheirOwnEarlierLikes() {
        User author = newUser("author");
        User friend = newUser("friend");
        FriendRequest link = befriend(author, friend);
        FeedPostDto post = postVideo(author);
        as(friend);
        reactions.like(post.id());
        reactions.comment(post.id(), "before");
        assertThat(feed.get(post.id()).likeCount()).isEqualTo(1);

        friendRequestRepository.deleteById(link.getId());

        as(friend);
        assertThatThrownBy(() -> feed.get(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(post.id(), FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.unlike(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comments(post.id(), null, 20)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comment(post.id(), "after")).isInstanceOf(NotFoundException.class);
        assertThat(feed.page(null, null, 12).items()).isEmpty();
    }

    @Test
    void aBannedAuthorsPostsDisappearForFriends() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        author.setBanned(true);
        userRepository.save(author);

        assertEverythingRefused(friend, post.id());
    }

    @Test
    void aSuspendedAuthorsPostsDisappearForFriendsUntilTheSuspensionEnds() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        author.setSuspendedUntil(T0.plusSeconds(3600));
        userRepository.save(author);

        assertEverythingRefused(friend, post.id());

        clock.set(T0.plusSeconds(3601));
        as(friend);
        assertThatCode(() -> feed.get(post.id())).doesNotThrowAnyException();
    }

    @Test
    void anotherFriendsPostIsNotVisibleThroughAMutualFriend() {
        User author = newUser("author");
        User middle = friendOf(author);
        User far = newUser("far");
        befriend(middle, far);
        FeedPostDto post = postVideo(author);

        assertEverythingRefused(far, post.id());
    }

    @Test
    void aDeletedPostIsGoneForTheAuthorAndFriendsAlike() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        as(author);
        feed.delete(post.id());

        as(author);
        assertThatThrownBy(() -> feed.get(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(post.id(), FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(post.id())).isInstanceOf(NotFoundException.class);
        as(friend);
        assertThatThrownBy(() -> feed.get(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comment(post.id(), "late")).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aPostWhoseAuthorDeletedTheirAccountIsInvisibleToEveryone() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        userRepository.deleteById(author.getId());

        as(friend);
        assertThatThrownBy(() -> feed.get(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(post.id(), FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(post.id())).isInstanceOf(NotFoundException.class);
        assertThat(feed.page(null, null, 12).items()).isEmpty();
    }

    @Test
    void aPostWithoutAVideoHasNoVideoOrPosterToFetch() {
        User author = newUser("author");
        FeedPostDto photo = postPhoto(author);

        as(author);
        assertThat(feed.media(photo.id(), FeedMediaKind.PHOTO).contentType()).isEqualTo("image/jpeg");
        assertThatThrownBy(() -> feed.media(photo.id(), FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(photo.id(), FeedMediaKind.POSTER)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aPostIdThatNeverExistedIsNotFoundNotAnError() {
        as(newUser("someone"));

        assertThatThrownBy(() -> feed.get(Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aPostsLikeAndCommentCountsLeaveOutBannedAndSuspendedPeople() {
        User author = newUser("author");
        User fine = friendOf(author);
        User banned = friendOf(author);
        User suspended = friendOf(author);
        FeedPostDto post = postVideo(author);
        for (User user : new User[]{fine, banned, suspended}) {
            as(user);
            reactions.like(post.id());
            reactions.comment(post.id(), "hi from " + user.getUsername());
        }
        banned.setBanned(true);
        userRepository.save(banned);
        suspended.setSuspendedUntil(T0.plusSeconds(60));
        userRepository.save(suspended);

        as(author);
        FeedPostDto seen = feed.get(post.id());
        assertThat(seen.likeCount()).isEqualTo(1);
        assertThat(seen.commentCount()).isEqualTo(1);
        assertThat(reactions.comments(post.id(), null, 20).items()).extracting(c -> c.user().id())
                .containsExactly(fine.getId());
    }
}
