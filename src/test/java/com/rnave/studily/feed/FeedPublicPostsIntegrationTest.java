package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.friend.FriendDtos.RelationshipStatus;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestStatus;
import com.rnave.studily.friend.FriendService;
import com.rnave.studily.moderation.ReportController.CreateReportRequest;
import com.rnave.studily.moderation.ReportKind;
import com.rnave.studily.moderation.ReportReason;
import com.rnave.studily.moderation.ReportService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedPublicPostsIntegrationTest extends FeedIntegrationTest {

    @Autowired
    ReportService reportService;

    @Autowired
    FriendService friendService;

    private List<Long> feedOf(User viewer) {
        as(viewer);
        return ids(feed.page(null, null, 24));
    }

    private List<Long> profileOf(User author, User viewer) {
        as(viewer);
        return ids(feed.page(author.getId(), null, 24));
    }

    private static List<Long> ids(PageResponse<FeedPostDto> page) {
        return page.items().stream().map(FeedPostDto::id).toList();
    }

    private void assertHidden(Long postId, User viewer) {
        assertThat(feedOf(viewer)).doesNotContain(postId);
        assertThatThrownBy(() -> feed.get(postId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(postId, FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.media(postId, FeedMediaKind.POSTER)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.like(postId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comments(postId, null, 20)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reactions.comment(postId, "hi")).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> report(postId)).isInstanceOf(NotFoundException.class);
    }

    private void report(Long postId) {
        reportService.create(new CreateReportRequest(ReportKind.POST, null, null, postId, null,
                ReportReason.SPAM, null));
    }

    @Test
    void aStrangerCanSeeReactToAndReportAPublicPost() {
        User author = newUser("author");
        User stranger = newUser("stranger");
        Long id = postPublic(author).id();

        assertThat(feedOf(stranger)).containsExactly(id);
        assertThat(profileOf(author, stranger)).containsExactly(id);
        assertThat(feed.get(id).user().id()).isEqualTo(author.getId());
        assertThat(feed.media(id, FeedMediaKind.VIDEO).bytes()).isEqualTo(mp4().length);
        assertThat(feed.media(id, FeedMediaKind.POSTER).contentType()).isEqualTo("image/jpeg");
        assertThat(reactions.like(id).likeCount()).isEqualTo(1);
        assertThat(reactions.comment(id, "nice").canDelete()).isTrue();
        assertThat(reactions.comments(id, null, 20).items()).hasSize(1);
        assertThat(notificationCount(author)).isEqualTo(2);
        assertThatCode(() -> report(id)).doesNotThrowAnyException();
    }

    @Test
    void newAndExistingPostsDefaultToFriendsOnly() {
        assertThat(new FeedPost().getVisibility()).isEqualTo(FeedPostVisibility.FRIENDS);
        assertThat(jdbc.queryForObject("""
                SELECT column_default FROM information_schema.columns
                WHERE table_name = 'feed_posts' AND column_name = 'visibility'
                """, String.class)).startsWith("'FRIENDS'");
    }

    @Test
    void theFeedMixesMyPostsFriendsPostsAndPublicPostsNewestFirst() {
        User me = newUser("me");
        User friend = friendOf(me);
        User stranger = newUser("stranger");
        Long strangerPublic = postPublic(stranger).id();
        Long friendOnly = postVideo(friend).id();
        Long strangerOnly = postVideo(stranger).id();
        Long friendPublic = postPublic(friend).id();
        Long mine = postVideo(me).id();

        assertThat(feedOf(me)).containsExactly(mine, friendPublic, friendOnly, strangerPublic);
        assertThat(feedOf(stranger)).containsExactly(friendPublic, strangerOnly, strangerPublic);
    }

    @Test
    void pagingWalksPublicAndFriendsPostsOnceEach() {
        User me = newUser("me");
        User friend = friendOf(me);
        User stranger = newUser("stranger");
        List<Long> expected = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            expected.add(postPublic(stranger).id());
            postVideo(stranger);
            expected.add(postVideo(friend).id());
        }

        as(me);
        List<Long> seen = new ArrayList<>();
        Long cursor = null;
        PageResponse<FeedPostDto> page;
        do {
            page = feed.page(null, cursor, 3);
            seen.addAll(ids(page));
            cursor = seen.getLast();
        } while (page.hasMore());

        assertThat(seen).containsExactlyElementsOf(expected.reversed());
    }

    @Test
    void aProfileShowsNonFriendsOnlyThePublicPosts() {
        User author = newUser("author");
        User friend = friendOf(author);
        User pending = newUser("pending");
        request(pending, author, FriendRequestStatus.PENDING);
        Long hidden = postVideo(author).id();
        Long open = postPublic(author).id();

        assertThat(profileOf(author, friend)).containsExactly(open, hidden);
        assertThat(profileOf(author, author)).containsExactly(open, hidden);
        assertThat(profileOf(author, pending)).containsExactly(open);
        assertThat(profileOf(author, newUser("stranger"))).containsExactly(open);
    }

    @Test
    void anExFriendKeepsOnlyThePublicPosts() {
        User author = newUser("author");
        User friend = newUser("friend");
        FriendRequest link = befriend(author, friend);
        Long hidden = postVideo(author).id();
        Long open = postPublic(author).id();

        friendRequestRepository.deleteById(link.getId());

        assertThat(feedOf(friend)).containsExactly(open);
        assertHidden(hidden, friend);
    }

    @Test
    void aBannedOrSuspendedAuthorsPublicPostsAreHiddenFromEveryoneElse() {
        User author = newUser("author");
        User friend = friendOf(author);
        User stranger = newUser("stranger");
        Long id = postPublic(author).id();
        author.setSuspendedUntil(T0.plusSeconds(3600));
        author = userRepository.save(author);

        assertHidden(id, stranger);
        assertHidden(id, friend);
        Long authorId = author.getId();
        assertThatThrownBy(() -> feed.page(authorId, null, 12)).isInstanceOf(NotFoundException.class);

        clock.set(T0.plusSeconds(3601));
        assertThat(feedOf(stranger)).containsExactly(id);

        author.setSuspendedUntil(null);
        author.setBanned(true);
        userRepository.save(author);
        assertHidden(id, stranger);
        assertHidden(id, friend);
    }

    @Test
    void aDeletedPublicPostIsGoneForStrangers() {
        User author = newUser("author");
        Long id = postPublic(author).id();
        as(author);
        feed.delete(id);

        assertHidden(id, newUser("stranger"));
    }

    @Test
    void theAuthorCanSwitchAPostBothWaysAndAccessFollowsAtOnce() {
        User author = newUser("author");
        User friend = friendOf(author);
        User stranger = newUser("stranger");
        Long id = postVideo(author).id();
        assertHidden(id, stranger);

        as(author);
        assertThat(feed.setVisibility(id, FeedPostVisibility.PUBLIC).visibility()).isEqualTo(FeedPostVisibility.PUBLIC);
        assertThat(feedOf(stranger)).containsExactly(id);
        reactions.like(id);

        as(author);
        assertThat(feed.setVisibility(id, FeedPostVisibility.FRIENDS).likeCount()).isEqualTo(1);
        assertHidden(id, stranger);
        assertThat(feedOf(friend)).containsExactly(id);
    }

    @Test
    void onlyTheAuthorCanChangeWhoSeesAPost() {
        User author = newUser("author");
        User friend = friendOf(author);
        Long id = postVideo(author).id();
        Long open = postPublic(author).id();

        for (User other : List.of(friend, newUser("stranger"))) {
            as(other);
            assertThatThrownBy(() -> feed.setVisibility(id, FeedPostVisibility.PUBLIC))
                    .isInstanceOf(NotFoundException.class);
            assertThatThrownBy(() -> feed.setVisibility(open, FeedPostVisibility.FRIENDS))
                    .isInstanceOf(NotFoundException.class);
        }
        assertThat(stored(id).getVisibility()).isEqualTo(FeedPostVisibility.FRIENDS);
        assertThat(stored(open).getVisibility()).isEqualTo(FeedPostVisibility.PUBLIC);

        as(author);
        feed.delete(id);
        assertThatThrownBy(() -> feed.setVisibility(id, FeedPostVisibility.PUBLIC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void everyPostSaysHowTheViewerIsConnectedToItsAuthor() {
        User author = newUser("author");
        User friend = friendOf(author);
        User asked = newUser("asked");
        User wasAsked = newUser("was-asked");
        User stranger = newUser("stranger");
        Long sent = request(asked, author, FriendRequestStatus.PENDING).getId();
        Long received = request(author, wasAsked, FriendRequestStatus.PENDING).getId();
        Long id = postPublic(author).id();

        assertConnection(id, author, RelationshipStatus.SELF, null);
        assertConnection(id, stranger, RelationshipStatus.NONE, null);
        assertConnection(id, asked, RelationshipStatus.OUTGOING_PENDING, sent);
        assertConnection(id, wasAsked, RelationshipStatus.INCOMING_PENDING, received);
        as(friend);
        assertThat(feed.get(id).relationship()).isEqualTo(RelationshipStatus.FRIENDS);
        assertThat(feed.page(null, null, 12).items().getFirst().relationship()).isEqualTo(RelationshipStatus.FRIENDS);
    }

    @Test
    void followingSendsAFriendRequestThatOpensFriendsOnlyPostsOnceAccepted() {
        User author = newUser("author");
        User stranger = newUser("stranger");
        Long hidden = postVideo(author).id();
        Long open = postPublic(author).id();

        as(stranger);
        Long requestId = friendService.sendRequest(author.getId()).id();
        assertConnection(open, stranger, RelationshipStatus.OUTGOING_PENDING, requestId);
        assertHidden(hidden, stranger);

        as(author);
        friendService.accept(requestId);
        assertThat(feedOf(stranger)).containsExactly(open, hidden);
    }

    private void assertConnection(Long postId, User viewer, RelationshipStatus status, Long requestId) {
        as(viewer);
        for (FeedPostDto post : List.of(feed.get(postId), feed.page(null, null, 12).items().getFirst())) {
            assertThat(post.id()).isEqualTo(postId);
            assertThat(post.relationship()).isEqualTo(status);
            assertThat(post.requestId()).isEqualTo(requestId);
        }
    }
}
