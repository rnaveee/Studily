package com.rnave.studily.feed;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface FeedPostRepository extends JpaRepository<FeedPost, Long> {

    List<FeedPost> findByUserIdAndIdLessThanAndDeletedAtIsNullOrderByIdDesc(Long userId, Long before, Limit limit);

    List<FeedPost> findByUserIdAndVisibilityAndIdLessThanAndDeletedAtIsNullOrderByIdDesc(
            Long userId, FeedPostVisibility visibility, Long before, Limit limit);

    @Query("""
            select p from FeedPost p
            where p.deletedAt is null and p.id < :before
              and (p.userId in :circle
                or (p.visibility = com.rnave.studily.feed.FeedPostVisibility.PUBLIC
                    and exists (
                        select u.id from User u
                        where u.id = p.userId and u.banned = false
                          and (u.suspendedUntil is null or u.suspendedUntil <= :now))))
            order by p.id desc
            """)
    List<FeedPost> findFeed(@Param("circle") Collection<Long> circle, @Param("before") Long before,
                            @Param("now") Instant now, Limit limit);

    Optional<FeedPost> findByIdAndDeletedAtIsNull(Long id);

    Optional<FeedPost> findByShareTokenAndDeletedAtIsNull(String shareToken);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update FeedPost p set p.shareToken = coalesce(p.shareToken, :token)
            where p.id = :id and p.userId = :userId and p.deletedAt is null
            """)
    int share(@Param("id") Long id, @Param("userId") Long userId, @Param("token") String token);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update FeedPost p set p.shareToken = null
            where p.id = :id and p.userId = :userId and p.deletedAt is null
            """)
    int unshare(@Param("id") Long id, @Param("userId") Long userId);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update FeedPost p set p.visibility = :visibility
            where p.id = :id and p.userId = :userId and p.deletedAt is null
            """)
    int changeVisibility(@Param("id") Long id, @Param("userId") Long userId,
                         @Param("visibility") FeedPostVisibility visibility);

    boolean existsBySessionId(Long sessionId);

    long countByUserIdAndCreatedAtAfter(Long userId, Instant since);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update FeedPost p set p.deletedAt = :now, p.sessionId = null
            where p.id = :id and p.userId = :userId and p.deletedAt is null
            """)
    int hideOwn(@Param("id") Long id, @Param("userId") Long userId, @Param("now") Instant now);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update FeedPost p set p.deletedAt = :now, p.sessionId = null
            where p.id = :id and p.deletedAt is null
            """)
    int hide(@Param("id") Long id, @Param("now") Instant now);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(nativeQuery = true, value = """
            DELETE FROM feed_posts p
            WHERE (p.deleted_at IS NOT NULL OR p.user_id IS NULL)
              AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.post_id = p.id AND r.status = 'OPEN')
            """)
    int purgeHidden();
}
