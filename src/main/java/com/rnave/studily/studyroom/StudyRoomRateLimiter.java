package com.rnave.studily.studyroom;

import com.rnave.studily.config.SlidingWindowRateLimiter;
import com.rnave.studily.config.TooManyRequestsException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class StudyRoomRateLimiter {

    private static final long WINDOW_MS = 60_000;
    static final int LIMIT_PER_MINUTE = 20;

    private final SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(LIMIT_PER_MINUTE, WINDOW_MS);

    public void check(Long userId) {
        if (!limiter.tryConsume("user:" + userId)) {
            throw new TooManyRequestsException("Too many room attempts. Wait a minute and try again.");
        }
    }

    @Scheduled(fixedRate = 10 * WINDOW_MS)
    void evictStale() {
        limiter.evictStale();
    }
}
