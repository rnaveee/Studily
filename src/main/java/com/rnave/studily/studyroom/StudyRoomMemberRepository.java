package com.rnave.studily.studyroom;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface StudyRoomMemberRepository extends JpaRepository<StudyRoomMember, StudyRoomMember.Key> {

    boolean existsByRoomIdAndUserId(Long roomId, Long userId);

    @Query("select m from StudyRoomMember m join fetch m.user where m.room.id = :roomId order by m.joinedAt, m.user.id")
    List<StudyRoomMember> findAllWithUser(@Param("roomId") Long roomId);

    @Query("select m.user.id from StudyRoomMember m where m.room.id = :roomId and m.leftAt is null")
    List<Long> findCurrentUserIds(@Param("roomId") Long roomId);

    @Modifying
    @Query(value = """
            INSERT INTO study_room_members (room_id, user_id, joined_at) VALUES (:roomId, :userId, :now)
            ON CONFLICT (room_id, user_id) DO UPDATE SET left_at = NULL
            """, nativeQuery = true)
    int enter(@Param("roomId") Long roomId, @Param("userId") Long userId, @Param("now") Instant now);

    @Modifying
    @Query("""
            update StudyRoomMember m set m.leftAt = :now
            where m.room.id = :roomId and m.user.id = :userId and m.leftAt is null
            """)
    int leave(@Param("roomId") Long roomId, @Param("userId") Long userId, @Param("now") Instant now);
}
