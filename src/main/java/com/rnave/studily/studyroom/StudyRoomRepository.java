package com.rnave.studily.studyroom;

import com.rnave.studily.studysession.StudySessionStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.Optional;

public interface StudyRoomRepository extends JpaRepository<StudyRoom, Long> {

    Optional<StudyRoom> findByCode(String code);

    boolean existsByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from StudyRoom r where r.code = :code")
    Optional<StudyRoom> findByCodeForUpdate(@Param("code") String code);

    @Modifying
    @Query("update StudyRoom r set r.lastActiveAt = :now where r.id = :id and r.lastActiveAt < :now")
    int touch(@Param("id") Long id, @Param("now") Instant now);

    @Modifying
    @Query("""
            update StudyRoom r set r.closedAt = :now
            where r.closedAt is null
              and (r.createdAt <= :createdBefore
                   or (r.lastActiveAt <= :idleBefore
                       and not exists (select 1 from StudySession s where s.room = r and s.status in :open)))
            """)
    int closeFinished(@Param("now") Instant now, @Param("createdBefore") Instant createdBefore,
                      @Param("idleBefore") Instant idleBefore, @Param("open") Collection<StudySessionStatus> open);
}
