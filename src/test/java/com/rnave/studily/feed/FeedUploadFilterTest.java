package com.rnave.studily.feed;

import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.TooManyRequestsException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

class FeedUploadFilterTest {

    private HandlerExceptionResolver errors;
    private FeedUploadFilter filter;

    @BeforeEach
    void setUp() {
        errors = mock(HandlerExceptionResolver.class);
        filter = new FeedUploadFilter(errors);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private static void authenticate(long userId) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId, null, List.of()));
    }

    private static MockHttpServletRequest upload(long contentLength) {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/feed/posts") {
            @Override
            public long getContentLengthLong() {
                return contentLength;
            }
        };
        request.setRequestURI("/api/feed/posts");
        return request;
    }

    private void run(MockHttpServletRequest request, FilterChain chain) throws ServletException, IOException {
        filter.doFilter(request, new MockHttpServletResponse(), chain);
    }

    private RuntimeException rejection() {
        ArgumentCaptor<Exception> captor = ArgumentCaptor.forClass(Exception.class);
        verify(errors).resolveException(any(), any(), isNull(), captor.capture());
        return (RuntimeException) captor.getValue();
    }

    @Test
    void otherMethodsAndPathsAreNotCounted() throws Exception {
        authenticate(1);
        FilterChain chain = mock(FilterChain.class);
        for (int i = 0; i < FeedUploadFilter.ATTEMPTS_PER_HOUR + 5; i++) {
            MockHttpServletRequest get = new MockHttpServletRequest("GET", "/api/feed/posts");
            get.setRequestURI("/api/feed/posts");
            run(get, chain);
            MockHttpServletRequest like = new MockHttpServletRequest("POST", "/api/feed/posts/5/comments");
            like.setRequestURI("/api/feed/posts/5/comments");
            run(like, chain);
        }

        verify(chain, times((FeedUploadFilter.ATTEMPTS_PER_HOUR + 5) * 2)).doFilter(any(), any());
        verify(errors, never()).resolveException(any(), any(), any(), any());
    }

    @Test
    void anUnauthenticatedRequestPassesThroughForSecurityToRefuse() throws Exception {
        FilterChain chain = mock(FilterChain.class);

        run(upload(100), chain);

        verify(chain).doFilter(any(), any());
        verify(errors, never()).resolveException(any(), any(), any(), any());
    }

    @Test
    void anOversizedRequestIsRefusedBeforeTheBodyIsRead() throws Exception {
        authenticate(1);
        FilterChain chain = mock(FilterChain.class);

        run(upload(FeedUploadFilter.MAX_REQUEST_BYTES + 1), chain);

        verify(chain, never()).doFilter(any(), any());
        assertThat(rejection()).isInstanceOf(BadRequestException.class);
    }

    @Test
    void aRequestAtTheLimitIsAllowed() throws Exception {
        authenticate(1);
        FilterChain chain = mock(FilterChain.class);

        run(upload(FeedUploadFilter.MAX_REQUEST_BYTES), chain);

        verify(chain).doFilter(any(), any());
    }

    @Test
    void aSecondUploadFromTheSameUserWhileOneIsRunningIsRefused() throws Exception {
        authenticate(1);
        CountDownLatch inside = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<?> first = pool.submit(() -> {
                authenticate(1);
                try {
                    run(upload(10), (req, res) -> {
                        inside.countDown();
                        await(release);
                    });
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            });
            assertThat(inside.await(5, TimeUnit.SECONDS)).isTrue();
            FilterChain second = mock(FilterChain.class);

            run(upload(10), second);

            verify(second, never()).doFilter(any(), any());
            assertThat(rejection()).isInstanceOf(TooManyRequestsException.class);
            release.countDown();
            first.get(5, TimeUnit.SECONDS);
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void theUserAndTheSlotAreFreedWhenTheUploadFails() throws Exception {
        authenticate(1);
        FilterChain failing = (req, res) -> {
            throw new IllegalStateException("boom");
        };
        for (int i = 0; i < FeedUploadFilter.MAX_AT_ONCE + 2; i++) {
            assertThatThrownBy(() -> run(upload(10), failing)).isInstanceOf(IllegalStateException.class);
        }
        FilterChain next = mock(FilterChain.class);

        run(upload(10), next);

        verify(next).doFilter(any(), any());
    }

    @Test
    void slotsAreFreedWhenTheClientAbortsWithAnIoError() throws Exception {
        authenticate(1);
        for (int i = 0; i < 3; i++) {
            assertThatThrownBy(() -> run(upload(10), (req, res) -> {
                throw new IOException("client went away");
            })).isInstanceOf(IOException.class);
        }
        FilterChain next = mock(FilterChain.class);

        run(upload(10), next);

        verify(next).doFilter(any(), any());
    }

    @Test
    void theNinthSimultaneousUploadIsRefusedAndTheOneAfterAReleaseIsNot() throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        CountDownLatch inside = new CountDownLatch(FeedUploadFilter.MAX_AT_ONCE);
        ExecutorService pool = Executors.newFixedThreadPool(FeedUploadFilter.MAX_AT_ONCE);
        List<Future<?>> running = new ArrayList<>();
        try {
            for (int i = 0; i < FeedUploadFilter.MAX_AT_ONCE; i++) {
                long userId = 100 + i;
                running.add(pool.submit(() -> {
                    authenticate(userId);
                    try {
                        run(upload(10), (req, res) -> {
                            inside.countDown();
                            await(release);
                        });
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                }));
            }
            assertThat(inside.await(5, TimeUnit.SECONDS)).isTrue();
            authenticate(999);
            FilterChain ninth = mock(FilterChain.class);

            run(upload(10), ninth);

            verify(ninth, never()).doFilter(any(), any());
            assertThat(rejection()).isInstanceOf(TooManyRequestsException.class);
            release.countDown();
            for (Future<?> future : running) {
                future.get(5, TimeUnit.SECONDS);
            }
            FilterChain retry = mock(FilterChain.class);

            run(upload(10), retry);

            verify(retry).doFilter(any(), any());
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void aUserCanTryOnlyTwentyTimesAnHourEvenWhenEveryAttemptFinishes() throws Exception {
        authenticate(1);
        FilterChain chain = mock(FilterChain.class);
        for (int i = 0; i < FeedUploadFilter.ATTEMPTS_PER_HOUR; i++) {
            run(upload(10), chain);
        }
        FilterChain blocked = mock(FilterChain.class);

        run(upload(10), blocked);

        verify(blocked, never()).doFilter(any(), any());
        assertThat(rejection()).isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void oneUsersAttemptsDoNotUseUpAnotherUsersAllowance() throws Exception {
        authenticate(1);
        for (int i = 0; i < FeedUploadFilter.ATTEMPTS_PER_HOUR; i++) {
            run(upload(10), mock(FilterChain.class));
        }
        authenticate(2);
        FilterChain chain = mock(FilterChain.class);

        run(upload(10), chain);

        verify(chain).doFilter(any(), any());
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await(10, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
