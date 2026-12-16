package com.rnave.studily.feed;

import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.config.SlidingWindowRateLimiter;
import com.rnave.studily.config.TooManyRequestsException;
import com.rnave.studily.feed.FeedCommentRepository.CommentRow;
import com.rnave.studily.feed.FeedDtos.FeedCommentDto;
import com.rnave.studily.feed.FeedDtos.FeedLikeDto;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;
import org.springframework.data.domain.Limit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;

@Service
public class FeedReactionService {

    static final int MAX_COMMENT_PAGE = 50;
    static final int COMMENTS_PER_MINUTE = 10;

    private final SlidingWindowRateLimiter commentLimiter = new SlidingWindowRateLimiter(COMMENTS_PER_MINUTE, 60_000L);
    private final FeedAccess access;
    private final FeedPostRepository posts;
    private final FeedLikeRepository likes;
    private final FeedCommentRepository comments;
    private final FeedNotifier notifier;
    private final CurrentUser currentUser;
    private final Flairs flairs;
    private final Clock clock;

    public FeedReactionService(FeedAccess access, FeedPostRepository posts, FeedLikeRepository likes,
                               FeedCommentRepository comments, FeedNotifier notifier, CurrentUser currentUser,
                               Flairs flairs, Clock clock) {
        this.access = access;
        this.posts = posts;
        this.likes = likes;
        this.comments = comments;
        this.notifier = notifier;
        this.currentUser = currentUser;
        this.flairs = flairs;
        this.clock = clock;
    }

    public FeedLikeDto like(Long postId) {
        User me = currentUser.entity();
        FeedPost post = requireVisible(postId, me.getId());
        if (likes.add(postId, me.getId(), clock.instant()) > 0) {
            notifier.liked(post, me);
        }
        return likeState(postId, me.getId());
    }

    public FeedLikeDto unlike(Long postId) {
        Long me = currentUser.id();
        requireVisible(postId, me);
        likes.remove(postId, me);
        return likeState(postId, me);
    }

    @Transactional(readOnly = true)
    public PageResponse<FeedCommentDto> comments(Long postId, Long before, int size) {
        Long me = currentUser.id();
        FeedPost post = requireVisible(postId, me);
        int limit = Math.min(Math.max(size, 1), MAX_COMMENT_PAGE);
        List<CommentRow> found = comments.findVisible(
                postId, before == null ? Long.MAX_VALUE : before, clock.instant(), Limit.of(limit + 1));
        return new PageResponse<>(
                found.stream().limit(limit)
                        .map(row -> FeedCommentDto.from(row.comment(), row.author(), post, me, flairs))
                        .toList(),
                found.size() > limit);
    }

    public FeedCommentDto comment(Long postId, String content) {
        User me = currentUser.entity();
        FeedPost post = requireVisible(postId, me.getId());
        if (!commentLimiter.tryConsume(String.valueOf(me.getId()))) {
            throw new TooManyRequestsException("You're commenting too fast. Wait a minute and try again.");
        }
        FeedComment comment = new FeedComment();
        comment.setPostId(postId);
        comment.setUserId(me.getId());
        comment.setContent(content.strip());
        comment.setCreatedAt(clock.instant());
        comments.saveAndFlush(comment);
        notifier.commented(post, me, comment);
        return FeedCommentDto.from(comment, me, post, me.getId(), flairs);
    }

    @Transactional
    public void deleteComment(Long postId, Long commentId) {
        Long me = currentUser.id();
        Long authorId = posts.findById(postId).map(FeedPost::getUserId).orElse(null);
        FeedComment comment = comments.findById(commentId)
                .filter(c -> c.getPostId().equals(postId))
                .filter(c -> c.getUserId().equals(me) || me.equals(authorId))
                .orElseThrow(() -> new NotFoundException("Comment not found"));
        comments.delete(comment);
        if (authorId != null) {
            notifier.commentDeleted(authorId, commentId);
        }
    }

    @Scheduled(fixedRate = 10 * 60_000L)
    void evictStaleWindows() {
        commentLimiter.evictStale();
    }

    private FeedLikeDto likeState(Long postId, Long userId) {
        return likes.countByPost(List.of(postId), userId, clock.instant()).stream()
                .findFirst()
                .map(count -> new FeedLikeDto(count.total(), count.mine() > 0))
                .orElseGet(() -> new FeedLikeDto(0, false));
    }

    private FeedPost requireVisible(Long postId, Long userId) {
        return access.visiblePost(postId, userId).orElseThrow(() -> new NotFoundException("Post not found"));
    }
}
