package com.rnave.studily.feed;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface FeedLikeRepository extends JpaRepository<FeedLike, Long> {

    @Transactional
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO feed_likes (post_id, user_id, created_at) VALUES (:postId, :userId, :now)
            ON CONFLICT (post_id, user_id) DO NOTHING
            """)
    int add(@Param("postId") Long postId, @Param("userId") Long userId, @Param("now") Instant now);

    @Transactional
    @Modifying
    @Query("delete from FeedLike l where l.postId = :postId and l.userId = :userId")
    int remove(@Param("postId") Long postId, @Param("userId") Long userId);

    @Query("""
            select new com.rnave.studily.feed.FeedLikeRepository$LikeCount(
                l.postId, count(l), sum(case when l.userId = :me then 1L else 0L end))
            from FeedLike l, User u
            where l.postId in :postIds and u.id = l.userId
              and u.banned = false and (u.suspendedUntil is null or u.suspendedUntil <= :now)
            group by l.postId
            """)
    List<LikeCount> countByPost(@Param("postIds") Collection<Long> postIds, @Param("me") Long me,
                                @Param("now") Instant now);

    record LikeCount(Long postId, long total, long mine) {
    }
}
