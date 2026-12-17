package com.rnave.studily.progress;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "post_days")
@Getter
@Setter
public class PostDay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(nullable = false, updatable = false)
    private LocalDate localDate;

    @Column(nullable = false, updatable = false)
    private int dayNumber;

    @Column(name = "session_id", unique = true)
    private Long sessionId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}
