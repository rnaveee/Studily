package com.rnave.studily.config;

import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class EmailVerificationFilterTest {

    private UserRepository userRepository;
    private EmailVerificationFilter filter;
    private FilterChain filterChain;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        filter = new EmailVerificationFilter(userRepository);
        filterChain = mock(FilterChain.class);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAs(boolean verified) {
        User user = new User();
        user.setEmailVerified(verified);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(7L, null, List.of()));
    }

    private HttpServletRequest requestFor(String uri) {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn(uri);
        return request;
    }

    @Test
    void parseEndpoint_isBlockedForUnverifiedUsers() throws Exception {
        authenticateAs(false);
        HttpServletResponse response = mock(HttpServletResponse.class);
        StringWriter body = new StringWriter();
        when(response.getWriter()).thenReturn(new PrintWriter(body));

        filter.doFilter(requestFor("/api/courses/parse"), response, filterChain);

        verify(filterChain, never()).doFilter(any(), any());
        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        assertThat(body.toString())
                .contains("EMAIL_UNVERIFIED")
                .contains(EmailVerificationFilter.PARSE_MESSAGE);
    }

    @Test
    void parseEndpoint_isAllowedForVerifiedUsers() throws Exception {
        authenticateAs(true);

        filter.doFilter(requestFor("/api/courses/parse"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(1)).doFilter(any(), any());
    }

    @Test
    void capabilityCheck_staysOpenSoTheUiCanExplainWhyItIsLocked() throws Exception {
        authenticateAs(false);

        filter.doFilter(requestFor("/api/courses/parse/enabled"),
                mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(1)).doFilter(any(), any());
    }

    @Test
    void flashcardGeneration_isBlockedForUnverifiedUsersWithItsOwnMessage() throws Exception {
        authenticateAs(false);
        for (String path : new String[] {"/api/flashcard-sets/generate", "/api/flashcard-sets/42/generate"}) {
            HttpServletResponse response = mock(HttpServletResponse.class);
            StringWriter body = new StringWriter();
            when(response.getWriter()).thenReturn(new PrintWriter(body));

            filter.doFilter(requestFor(path), response, filterChain);

            verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
            assertThat(body.toString()).contains(EmailVerificationFilter.GENERATE_MESSAGE);
        }
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void flashcardGenerationAvailabilityAndOrdinarySetEndpoints_stayOpen() throws Exception {
        authenticateAs(false);

        filter.doFilter(requestFor("/api/flashcard-sets/generate/enabled"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/flashcard-sets/42"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(2)).doFilter(any(), any());
    }

    @Test
    void ordinaryCourseEndpoints_areNotGated() throws Exception {
        authenticateAs(false);

        filter.doFilter(requestFor("/api/courses"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/courses/12"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(2)).doFilter(any(), any());
    }

    @Test
    void activityEndpoints_areBlockedForUnverifiedUsers() throws Exception {
        authenticateAs(false);
        for (String path : new String[] {"/api/activity/friends", "/api/activity/friends/9/session"}) {
            HttpServletResponse response = mock(HttpServletResponse.class);
            StringWriter body = new StringWriter();
            when(response.getWriter()).thenReturn(new PrintWriter(body));

            filter.doFilter(requestFor(path), response, filterChain);

            verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
            assertThat(body.toString()).contains("EMAIL_UNVERIFIED").contains(EmailVerificationFilter.MESSAGE);
        }
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void activityEndpoints_areAllowedForVerifiedUsers() throws Exception {
        authenticateAs(true);

        filter.doFilter(requestFor("/api/activity/friends"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/activity/friends/9/session"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(2)).doFilter(any(), any());
    }

    @Test
    void roomEndpoints_areBlockedForUnverifiedUsers() throws Exception {
        authenticateAs(false);
        for (String path : new String[] {"/api/study-rooms", "/api/study-rooms/ABCD2345",
                "/api/study-rooms/ABCD2345/preview", "/api/study-rooms/ABCD2345/join",
                "/api/study-rooms/ABCD2345/leave"}) {
            HttpServletResponse response = mock(HttpServletResponse.class);
            StringWriter body = new StringWriter();
            when(response.getWriter()).thenReturn(new PrintWriter(body));

            filter.doFilter(requestFor(path), response, filterChain);

            verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
            assertThat(body.toString()).contains("EMAIL_UNVERIFIED").contains(EmailVerificationFilter.ROOM_MESSAGE);
        }
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void roomEndpoints_areAllowedForVerifiedUsers() throws Exception {
        authenticateAs(true);

        filter.doFilter(requestFor("/api/study-rooms"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/study-rooms/ABCD2345/join"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/study-rooms/ABCD2345"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(3)).doFilter(any(), any());
    }

    @Test
    void messagingRemainsGatedWithItsOwnMessage() throws Exception {
        authenticateAs(false);
        HttpServletResponse response = mock(HttpServletResponse.class);
        StringWriter body = new StringWriter();
        when(response.getWriter()).thenReturn(new PrintWriter(body));

        filter.doFilter(requestFor("/api/conversations"), response, filterChain);

        verify(filterChain, never()).doFilter(any(), any());
        assertThat(body.toString()).contains(EmailVerificationFilter.MESSAGE);
    }

    @Test
    void otherUsersProgress_isBlockedForUnverifiedUsers() throws Exception {
        authenticateAs(false);
        HttpServletResponse response = mock(HttpServletResponse.class);
        StringWriter body = new StringWriter();
        when(response.getWriter()).thenReturn(new PrintWriter(body));

        filter.doFilter(requestFor("/api/users/5/progress"), response, filterChain);

        verify(filterChain, never()).doFilter(any(), any());
        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        assertThat(body.toString()).contains("EMAIL_UNVERIFIED");
    }

    @Test
    void otherUsersBadges_isBlockedForUnverifiedUsers() throws Exception {
        authenticateAs(false);
        HttpServletResponse response = mock(HttpServletResponse.class);
        StringWriter body = new StringWriter();
        when(response.getWriter()).thenReturn(new PrintWriter(body));

        filter.doFilter(requestFor("/api/users/5/badges"), response, filterChain);

        verify(filterChain, never()).doFilter(any(), any());
        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        assertThat(body.toString()).contains("EMAIL_UNVERIFIED");
    }

    @Test
    void otherUsersProgressAndBadges_areAllowedForVerifiedUsers() throws Exception {
        authenticateAs(true);

        filter.doFilter(requestFor("/api/users/5/progress"), mock(HttpServletResponse.class), filterChain);
        filter.doFilter(requestFor("/api/users/5/badges"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(2)).doFilter(any(), any());
    }

    @Test
    void avatars_stayOpenForUnverifiedUsers() throws Exception {
        authenticateAs(false);

        filter.doFilter(requestFor("/api/users/5/avatar"), mock(HttpServletResponse.class), filterChain);

        verify(filterChain, times(1)).doFilter(any(), any());
    }

    private static <T> T any() {
        return org.mockito.ArgumentMatchers.any();
    }
}
