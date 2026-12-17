package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedPagingIntegrationTest extends FeedIntegrationTest {

    private Long insert(User user) {
        FeedPost post = new FeedPost();
        post.setUserId(user.getId());
        post.setStartedAt(T0.minusSeconds(3600));
        post.setStudiedMinutes(10);
        post.setPhotoKey("feed/" + user.getId() + "/" + UUID.randomUUID());
        post.setPhotoType("image/jpeg");
        post.setPhotoBytes(10L);
        post.setCreatedAt(T0);
        return posts.saveAndFlush(post).getId();
    }

    private List<Long> ids(PageResponse<FeedPostDto> page) {
        return page.items().stream().map(FeedPostDto::id).toList();
    }

    @Test
    void postsComeNewestFirstFromMeAndCurrentFriendsOnly() {
        User me = newUser("me");
        User friend = friendOf(me);
        User stranger = newUser("stranger");
        User pending = newUser("pending");
        request(pending, me, FriendRequestStatus.PENDING);
        Long a = insert(me);
        Long b = insert(friend);
        insert(stranger);
        insert(pending);
        Long c = insert(me);

        as(me);

        assertThat(ids(feed.page(null, null, 12))).containsExactly(c, b, a);
        as(friend);
        assertThat(ids(feed.page(null, null, 12))).containsExactly(c, b, a);
    }

    @Test
    void walkingThePagesSeesEveryPostOnceWithTheSameTimestampOnAllOfThem() {
        User me = newUser("me");
        User friend = friendOf(me);
        List<Long> all = new ArrayList<>();
        for (int i = 0; i < 13; i++) {
            all.add(insert(i % 2 == 0 ? me : friend));
        }
        as(me);

        List<Long> seen = new ArrayList<>();
        Long cursor = null;
        List<Integer> sizes = new ArrayList<>();
        PageResponse<FeedPostDto> page;
        do {
            page = feed.page(null, cursor, 5);
            sizes.add(page.items().size());
            seen.addAll(ids(page));
            cursor = page.items().isEmpty() ? null : page.items().get(page.items().size() - 1).id();
        } while (page.hasMore());

        assertThat(sizes).containsExactly(5, 5, 3);
        assertThat(seen).doesNotHaveDuplicates();
        assertThat(seen).containsExactlyElementsOf(all.reversed());
    }

    @Test
    void aFullLastPageDoesNotClaimThereIsMore() {
        User me = newUser("me");
        for (int i = 0; i < 6; i++) {
            insert(me);
        }
        as(me);
        PageResponse<FeedPostDto> first = feed.page(null, null, 3);
        PageResponse<FeedPostDto> second = feed.page(null, first.items().get(2).id(), 3);

        assertThat(first.hasMore()).isTrue();
        assertThat(second.items()).hasSize(3);
        assertThat(second.hasMore()).isFalse();
    }

    @Test
    void pastTheEndAndNonsenseCursorsGiveAnEmptyPage() {
        User me = newUser("me");
        Long only = insert(me);
        as(me);

        for (Long cursor : new Long[]{only, 1L, 0L, -7L, Long.MIN_VALUE}) {
            PageResponse<FeedPostDto> page = feed.page(null, cursor, 12);
            assertThat(page.items()).isEmpty();
            assertThat(page.hasMore()).isFalse();
        }
        assertThat(ids(feed.page(null, Long.MAX_VALUE, 12))).containsExactly(only);
    }

    @Test
    void anEmptyFeedIsAnEmptyPage() {
        as(newUser("lonely"));

        PageResponse<FeedPostDto> page = feed.page(null, null, 12);

        assertThat(page.items()).isEmpty();
        assertThat(page.hasMore()).isFalse();
    }

    @Test
    void pageSizeIsClampedBetweenOneAndTwentyFour() {
        User me = newUser("me");
        for (int i = 0; i < FeedService.MAX_PAGE_SIZE + 6; i++) {
            insert(me);
        }
        as(me);

        assertThat(feed.page(null, null, 1000).items()).hasSize(FeedService.MAX_PAGE_SIZE);
        assertThat(feed.page(null, null, Integer.MAX_VALUE).items()).hasSize(FeedService.MAX_PAGE_SIZE);
        assertThat(feed.page(null, null, 0).items()).hasSize(1);
        assertThat(feed.page(null, null, -3).items()).hasSize(1);
        assertThat(feed.page(null, null, Integer.MIN_VALUE).items()).hasSize(1);
        assertThat(feed.page(null, null, 24).hasMore()).isTrue();
    }

    @Test
    void aPostAddedBetweenPagesDoesNotShiftTheNextPage() {
        User me = newUser("me");
        List<Long> all = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            all.add(insert(me));
        }
        as(me);
        PageResponse<FeedPostDto> first = feed.page(null, null, 3);
        Long cursor = first.items().get(2).id();

        Long fresh = insert(me);

        as(me);
        PageResponse<FeedPostDto> second = feed.page(null, cursor, 3);
        assertThat(ids(first)).containsExactly(all.get(5), all.get(4), all.get(3));
        assertThat(ids(second)).containsExactly(all.get(2), all.get(1), all.get(0));
        assertThat(ids(feed.page(null, null, 3)).get(0)).isEqualTo(fresh);
    }

    @Test
    void aPostDeletedBetweenPagesLeavesNoGapAndNoRepeat() {
        User me = newUser("me");
        List<Long> all = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            all.add(insert(me));
        }
        as(me);
        PageResponse<FeedPostDto> first = feed.page(null, null, 3);
        Long cursor = first.items().get(2).id();

        feed.delete(all.get(5));
        feed.delete(all.get(3));
        feed.delete(all.get(1));

        PageResponse<FeedPostDto> second = feed.page(null, cursor, 3);
        assertThat(ids(second)).containsExactly(all.get(2), all.get(0));
        assertThat(second.hasMore()).isFalse();
    }

    @Test
    void theCursorPostItselfBeingDeletedStillPagesOnFromThere() {
        User me = newUser("me");
        List<Long> all = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            all.add(insert(me));
        }
        as(me);
        feed.delete(all.get(2));

        assertThat(ids(feed.page(null, all.get(2), 12))).containsExactly(all.get(1), all.get(0));
    }

    @Test
    void hiddenBannedSuspendedAndExFriendsPostsAreLeftOut() {
        User me = newUser("me");
        User banned = friendOf(me);
        User suspended = friendOf(me);
        User ex = newUser("ex");
        FriendRequest link = befriend(me, ex);
        User fine = friendOf(me);
        Long keep = insert(fine);
        insert(banned);
        insert(suspended);
        insert(ex);
        Long deleted = insert(me);
        banned.setBanned(true);
        userRepository.save(banned);
        suspended.setSuspendedUntil(T0.plusSeconds(60));
        userRepository.save(suspended);
        friendRequestRepository.deleteById(link.getId());
        as(me);
        feed.delete(deleted);

        assertThat(ids(feed.page(null, null, 24))).containsExactly(keep);
    }

    @Test
    void aPostsCountsAndMineFlagArePerViewerOnEveryPage() {
        User me = newUser("me");
        User friend = friendOf(me);
        Long mine = insert(me);
        Long theirs = insert(friend);
        as(friend);
        reactions.like(mine);
        reactions.like(theirs);
        reactions.comment(mine, "one");
        reactions.comment(mine, "two");

        as(me);
        List<FeedPostDto> seen = feed.page(null, null, 12).items();

        FeedPostDto first = seen.get(1);
        FeedPostDto second = seen.get(0);
        assertThat(first.id()).isEqualTo(mine);
        assertThat(first.mine()).isTrue();
        assertThat(first.likeCount()).isEqualTo(1);
        assertThat(first.liked()).isFalse();
        assertThat(first.commentCount()).isEqualTo(2);
        assertThat(second.id()).isEqualTo(theirs);
        assertThat(second.mine()).isFalse();
        assertThat(second.likeCount()).isEqualTo(1);
        assertThat(second.commentCount()).isZero();
    }

    @Test
    void oneFriendsPostsCanBePagedOnTheirOwn() {
        User me = newUser("me");
        User friend = friendOf(me);
        User other = friendOf(me);
        FeedPostDto first = postVideo(friend);
        postVideo(other);
        FeedPostDto second = postVideo(friend);
        FeedPostDto mine = postVideo(me);

        as(me);
        PageResponse<FeedPostDto> page = feed.page(friend.getId(), null, 1);
        assertThat(page.items()).extracting(FeedPostDto::id).containsExactly(second.id());
        assertThat(page.hasMore()).isTrue();
        PageResponse<FeedPostDto> last = feed.page(friend.getId(), second.id(), 1);
        assertThat(last.items()).extracting(FeedPostDto::id).containsExactly(first.id());
        assertThat(last.hasMore()).isFalse();
        assertThat(feed.page(me.getId(), null, 12).items()).extracting(FeedPostDto::id).containsExactly(mine.id());
    }

    @Test
    void friendsOnlyPostsOfSomeoneWhoIsNotAFriendAreLeftOutOfTheirPage() {
        User me = newUser("me");
        User stranger = newUser("stranger");
        User pending = newUser("pending");
        request(me, pending, FriendRequestStatus.PENDING);
        postVideo(stranger);
        postVideo(pending);

        as(me);
        for (User other : List.of(stranger, pending)) {
            assertThat(feed.page(other.getId(), null, 12).items()).isEmpty();
        }
        assertThatThrownBy(() -> feed.page(Long.MAX_VALUE, null, 12)).isInstanceOf(NotFoundException.class);
    }
}
