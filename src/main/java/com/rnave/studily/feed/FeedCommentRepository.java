package com.rnave.studily.feed;

import com.rnave.studily.user.User;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface FeedCommentRepository extends JpaRepository<FeedComment, Long> {

    @Query("""
            select new com.rnave.studily.feed.FeedCommentRepository$CommentRow(c, u)
            from FeedComment c, User u
            where c.postId = :postId and c.id < :before and u.id = c.userId
              and u.banned = false and (u.suspendedUntil is null or u.suspendedUntil <= :now)
            order by c.id desc
            """)
    List<CommentRow> findVisible(@Param("postId") Long postId, @Param("before") Long before,
                                 @Param("now") Instant now, Limit limit);

    @Query("""
            select new com.rnave.studily.feed.FeedCommentRepository$CommentCount(c.postId, count(c))
            from FeedComment c, User u
            where c.postId in :postIds and u.id = c.userId
              and u.banned = false and (u.suspendedUntil is null or u.suspendedUntil <= :now)
            group by c.postId
            """)
    List<CommentCount> countByPost(@Param("postIds") Collection<Long> postIds, @Param("now") Instant now);

    record CommentRow(FeedComment comment, User author) {
    }

    record CommentCount(Long postId, long total) {
    }
}
