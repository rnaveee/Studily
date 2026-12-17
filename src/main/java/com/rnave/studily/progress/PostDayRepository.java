package com.rnave.studily.progress;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;

public interface PostDayRepository extends JpaRepository<PostDay, Long> {

    int countByUserId(Long userId);

    boolean existsByUserIdAndLocalDate(Long userId, LocalDate localDate);

    boolean existsBySessionId(Long sessionId);
}
