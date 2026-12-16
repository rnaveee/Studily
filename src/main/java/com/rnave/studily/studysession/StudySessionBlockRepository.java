package com.rnave.studily.studysession;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StudySessionBlockRepository extends JpaRepository<StudySessionBlock, Long> {

    Optional<StudySessionBlock> findBySessionIdAndBlockIndex(Long sessionId, int idx);

    List<StudySessionBlock> findBySessionIdOrderByBlockIndex(Long sessionId);

    List<StudySessionBlock> findByStatusAndDueAtBeforeAndNotifiedAtIsNull(StudyBlockStatus s, Instant t);

    List<StudySessionBlock> findByStatusAndDueAtBefore(StudyBlockStatus s, Instant t);

    List<StudySessionBlock> findBySessionIdInOrderByBlockIndex(Collection<Long> sessionIds);

    @Query("""
            select b from StudySessionBlock b join fetch b.session s
            where s.room.id = :roomId and s.user.id <> :userId
              and b.status <> com.rnave.studily.studysession.StudyBlockStatus.MISSED
              and b.startedAt < :to and b.dueAt > :from
            """)
    List<StudySessionBlock> findOthersInRoom(@Param("roomId") Long roomId, @Param("userId") Long userId,
                                             @Param("from") Instant from, @Param("to") Instant to);
}
