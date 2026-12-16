package com.rnave.studily.activity;

import com.rnave.studily.user.User;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends Repository<User, Long> {

    String VISIBLE_FRIENDS = """
            select new com.rnave.studily.activity.ActivityRepository$FriendRow(
                u.id, u.username, u.name,
                case when u.avatarImage is not null then u.avatarKey else null end,
                u.equippedFlairCode, u.shareOnlineStatus, u.shareSessionStatus, u.shareSessionView,
                case when exists (
                    select s.id from StudySession s
                    where s.user = u and s.status = com.rnave.studily.studysession.StudySessionStatus.ACTIVE
                ) then true else false end)
            from User u
            where u.banned = false
              and (u.suspendedUntil is null or u.suspendedUntil <= :now)
              and exists (
                select f.id from FriendRequest f
                where f.status = com.rnave.studily.friend.FriendRequestStatus.ACCEPTED
                  and ((f.requester.id = :me and f.addressee = u) or (f.addressee.id = :me and f.requester = u)))
            """;

    @Query(VISIBLE_FRIENDS)
    List<FriendRow> findFriends(@Param("me") Long me, @Param("now") Instant now);

    @Query(VISIBLE_FRIENDS + " and u.id = :friendId")
    Optional<FriendRow> findFriend(@Param("me") Long me, @Param("friendId") Long friendId, @Param("now") Instant now);

    @Query("""
            select new com.rnave.studily.activity.ActivityRepository$TaskCounts(count(t.doneAt), count(t))
            from StudySessionTask t where t.session.id = :sessionId
            """)
    TaskCounts countTasks(@Param("sessionId") Long sessionId);

    record FriendRow(
            Long userId,
            String username,
            String name,
            String avatarKey,
            String flairCode,
            boolean shareOnlineStatus,
            boolean shareSessionStatus,
            boolean shareSessionView,
            boolean sessionActive) {
    }

    record TaskCounts(long done, long total) {
    }
}
