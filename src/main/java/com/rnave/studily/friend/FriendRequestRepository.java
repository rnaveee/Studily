package com.rnave.studily.friend;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface FriendRequestRepository extends JpaRepository<FriendRequest, Long> {

    List<FriendRequest> findByAddresseeIdAndStatusOrderByCreatedAtDesc(Long addresseeId, FriendRequestStatus status);

    List<FriendRequest> findByRequesterIdAndStatusOrderByCreatedAtDesc(Long requesterId, FriendRequestStatus status);

    List<FriendRequest> findByRequesterIdOrAddresseeId(Long requesterId, Long addresseeId);

    @Query("""
            select f from FriendRequest f
            where f.status = com.rnave.studily.friend.FriendRequestStatus.ACCEPTED
              and (f.requester.id = :userId or f.addressee.id = :userId)
            order by f.respondedAt desc
            """)
    List<FriendRequest> findFriendsOf(@Param("userId") Long userId);

    @Query("""
            select f from FriendRequest f
            where (f.requester.id = :a and f.addressee.id = :b)
               or (f.requester.id = :b and f.addressee.id = :a)
            """)
    Optional<FriendRequest> findBetween(@Param("a") Long a, @Param("b") Long b);

    @Query("""
            select f from FriendRequest f
            where (f.requester.id = :me and f.addressee.id in :others)
               or (f.addressee.id = :me and f.requester.id in :others)
            """)
    List<FriendRequest> findBetweenAny(@Param("me") Long me, @Param("others") Collection<Long> others);

    @Query("""
            select count(f) from FriendRequest f
            where f.status = com.rnave.studily.friend.FriendRequestStatus.ACCEPTED
              and (f.requester.id = :userId or f.addressee.id = :userId)
            """)
    long countFriendsOf(@Param("userId") Long userId);

    @Query("""
            select count(f) from FriendRequest f
            where f.status = com.rnave.studily.friend.FriendRequestStatus.ACCEPTED
              and ((f.requester.id = :userId and f.addressee.schoolKey = :schoolKey)
                or (f.addressee.id = :userId and f.requester.schoolKey = :schoolKey))
            """)
    long countSchoolmateFriendsOf(@Param("userId") Long userId, @Param("schoolKey") String schoolKey);
}
