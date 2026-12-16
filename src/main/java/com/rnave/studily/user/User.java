package com.rnave.studily.user;

import com.rnave.studily.gpa.GpaScale;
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
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;

@Entity
@Table(name = "users")
@DynamicUpdate
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false, unique = true)
    private String username;

    private String name;
    private String school;
    private String schoolKey;
    private String schoolId;
    private Integer year;
    private String major;

    @Column(length = 1000)
    private String bio;

    private byte[] avatarImage;
    private String avatarContentType;
    private String avatarKey;

    @Column(nullable = false)
    private int avatarVersion = 0;

    @Column(nullable = false)
    private int tokenVersion = 0;

    @Column(nullable = false)
    private boolean emailVerified = false;

    @Column(nullable = false)
    private boolean readReceipts = true;

    @Column(nullable = false)
    private boolean shareOnlineStatus = true;

    @Column(nullable = false)
    private boolean shareSessionStatus = true;

    @Column(nullable = false)
    private boolean shareSessionView = true;

    @Column(length = 64)
    private String timezone;

    @Enumerated(EnumType.STRING)
    @Column(name = "gpa_scale", length = 16)
    private GpaScale gpaScale;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ScheduleVisibility scheduleVisibility = ScheduleVisibility.FRIENDS;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    private Instant lastActiveAt;

    private Instant welcomedAt;

    @Column(name = "dismissed_hints", length = 255)
    private String dismissedHints;

    @Column(name = "equipped_flair_code", length = 48)
    private String equippedFlairCode;

    @Column(name = "bot_top_code", length = 48)
    private String botTopCode = "hoodie_classic";

    @Column(name = "bot_bottom_code", length = 48)
    private String botBottomCode = "pants_joggers";

    private Instant suspendedUntil;

    @Column(nullable = false)
    private boolean banned = false;

    public boolean isSuspendedAt(Instant now) {
        return banned || (suspendedUntil != null && suspendedUntil.isAfter(now));
    }
}
