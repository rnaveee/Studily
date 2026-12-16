package com.rnave.studily.feed;

import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.SlidingWindowRateLimiter;
import com.rnave.studily.config.TooManyRequestsException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.lang.NonNull;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

@Component
public class FeedUploadFilter extends OncePerRequestFilter {

    static final long MAX_REQUEST_BYTES = 40L * 1024 * 1024;
    static final int MAX_AT_ONCE = 8;
    static final int ATTEMPTS_PER_HOUR = 20;

    private static final String PATH = "/api/feed/posts";
    private static final long HOUR_MS = 60 * 60_000L;

    private final SlidingWindowRateLimiter attempts = new SlidingWindowRateLimiter(ATTEMPTS_PER_HOUR, HOUR_MS);
    private final Semaphore slots = new Semaphore(MAX_AT_ONCE);
    private final Set<Long> uploading = ConcurrentHashMap.newKeySet();
    private final HandlerExceptionResolver errors;

    public FeedUploadFilter(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) {
        this.errors = errors;
    }

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        return !"POST".equals(request.getMethod()) || !PATH.equals(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain) throws ServletException, IOException {

        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Long userId)) {
            filterChain.doFilter(request, response);
            return;
        }
        if (request.getContentLengthLong() > MAX_REQUEST_BYTES) {
            reject(request, response, new BadRequestException("That upload is too large."));
            return;
        }
        if (!uploading.add(userId)) {
            reject(request, response, new TooManyRequestsException("You're already posting. Wait for it to finish."));
            return;
        }
        try {
            if (!attempts.tryConsume("user:" + userId)) {
                reject(request, response, new TooManyRequestsException("You've tried to post a lot. Try again in an hour."));
                return;
            }
            if (!slots.tryAcquire()) {
                reject(request, response,
                        new TooManyRequestsException("A lot of people are posting right now. Try again in a minute."));
                return;
            }
            try {
                filterChain.doFilter(request, response);
            } finally {
                slots.release();
            }
        } finally {
            uploading.remove(userId);
        }
    }

    private void reject(HttpServletRequest request, HttpServletResponse response, RuntimeException reason) {
        errors.resolveException(request, response, null, reason);
    }

    @Scheduled(fixedRate = 10 * HOUR_MS)
    void evictStale() {
        attempts.evictStale();
    }
}
