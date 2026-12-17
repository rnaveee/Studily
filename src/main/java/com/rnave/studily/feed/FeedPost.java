package com.rnave.studily.feed;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "feed_posts")
@Getter
@Setter
public class FeedPost {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "session_id", unique = true)
    private Long sessionId;

    @Column(nullable = false)
    private Instant startedAt;

    @Column(nullable = false)
    private int studiedMinutes;

    private String videoKey;

    @Column(length = 16)
    private String videoType;

    private Long videoBytes;

    private String posterKey;

    @Column(length = 16)
    private String posterType;

    private Long posterBytes;

    private String photoKey;

    @Column(length = 16)
    private String photoType;

    private Long photoBytes;

    private Integer width;

    private Integer height;

    @Column(length = 43)
    private String shareToken;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FeedPostVisibility visibility = FeedPostVisibility.FRIENDS;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    private Instant deletedAt;
}
