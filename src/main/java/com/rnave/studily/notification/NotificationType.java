package com.rnave.studily.notification;

public enum NotificationType {
    DEADLINE_REMINDER(21_600),
    CLASS_REMINDER(2_700),
    EVENT_TODAY(21_600),
    ITEM_WEEK_AHEAD(86_400),
    EXAM_TODAY(21_600),
    EXAM_COUNTDOWN(43_200),
    ANNOUNCEMENT(86_400),
    FRIEND_REQUEST(86_400),
    FEED_REVIEW(86_400),
    FEED_UPDATE(86_400),
    REFERRAL_REWARD(86_400),
    DONATION_THANKS(86_400),
    POST_LIKE(86_400),
    POST_COMMENT(86_400);

    private final int pushTtlSeconds;

    NotificationType(int pushTtlSeconds) {
        this.pushTtlSeconds = pushTtlSeconds;
    }

    public int pushTtlSeconds() {
        return pushTtlSeconds;
    }
}
