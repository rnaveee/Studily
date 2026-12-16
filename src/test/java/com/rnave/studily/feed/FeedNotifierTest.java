package com.rnave.studily.feed;

import com.rnave.studily.notification.NotificationDispatcher;
import com.rnave.studily.notification.NotificationPrefs;
import com.rnave.studily.notification.NotificationPrefsService;
import com.rnave.studily.notification.NotificationRepository;
import com.rnave.studily.notification.NotificationType;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FeedNotifierTest {

    private NotificationDispatcher dispatcher;
    private NotificationRepository notifications;
    private NotificationPrefsService prefs;
    private UserRepository users;
    private FeedNotifier notifier;
    private User author;
    private User fan;
    private FeedPost post;

    @BeforeEach
    void setUp() {
        dispatcher = mock(NotificationDispatcher.class);
        notifications = mock(NotificationRepository.class);
        prefs = mock(NotificationPrefsService.class);
        users = mock(UserRepository.class);
        notifier = new FeedNotifier(dispatcher, notifications, prefs, users);
        author = user(1L, "author", "Author");
        fan = user(2L, "fan", "Fan Person");
        post = new FeedPost();
        post.setId(9L);
        post.setUserId(1L);
        post.setStudiedMinutes(45);
        NotificationPrefs on = new NotificationPrefs();
        when(prefs.prefsFor(1L)).thenReturn(on);
        when(users.findById(1L)).thenReturn(Optional.of(author));
    }

    private static User user(Long id, String username, String name) {
        User user = new User();
        user.setId(id);
        user.setUsername(username);
        user.setName(name);
        return user;
    }

    private static FeedComment comment(Long id, String content) {
        FeedComment comment = new FeedComment();
        comment.setId(id);
        comment.setContent(content);
        return comment;
    }

    @Test
    void liked_dispatchesToTheAuthorWithAPerLikerKey() {
        notifier.liked(post, fan);

        verify(dispatcher).dispatch(author, NotificationType.POST_LIKE, 9L, "POST_LIKE:9:2",
                "Fan Person liked your post", "Your 45 minute study session", "/social?post=9");
    }

    @Test
    void commented_dispatchesWithAPerCommentKeyAndThePreview() {
        notifier.commented(post, fan, comment(5L, "great work"));

        verify(dispatcher).dispatch(author, NotificationType.POST_COMMENT, 9L, "POST_COMMENT:5",
                "Fan Person commented on your post", "great work", "/social?post=9");
    }

    @Test
    void nothingIsSentForYourOwnPost() {
        notifier.liked(post, author);
        notifier.commented(post, author, comment(5L, "me"));

        verify(dispatcher, never()).dispatch(any(), any(), any(), anyString(), anyString(), anyString(), anyString());
        verify(prefs, never()).prefsFor(any());
    }

    @Test
    void nothingIsSentWhenTheAuthorTurnedTheSettingOff() {
        NotificationPrefs off = new NotificationPrefs();
        off.setSocialFeed(false);
        when(prefs.prefsFor(1L)).thenReturn(off);

        notifier.liked(post, fan);
        notifier.commented(post, fan, comment(5L, "hi"));

        verify(dispatcher, never()).dispatch(any(), any(), any(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void theSettingDefaultsToOn() {
        assertThat(new NotificationPrefs().isSocialFeed()).isTrue();
    }

    @Test
    void aBlankNameFallsBackToTheUsername() {
        fan.setName("  ");

        notifier.liked(post, fan);

        verify(dispatcher).dispatch(eq(author), eq(NotificationType.POST_LIKE), eq(9L), anyString(),
                eq("fan liked your post"), anyString(), anyString());
    }

    @Test
    void longNamesAndPreviewsAreShortenedByCodePointWithoutSplittingEmoji() {
        fan.setName("n".repeat(200));
        String emoji = "😀".repeat(300);

        notifier.commented(post, fan, comment(5L, emoji));

        verify(dispatcher).dispatch(eq(author), eq(NotificationType.POST_COMMENT), eq(9L), eq("POST_COMMENT:5"),
                eq("n".repeat(77) + "... commented on your post"),
                eq("😀".repeat(137) + "..."), eq("/social?post=9"));
    }

    @Test
    void aFailingDispatchNeverBreaksTheLikeOrComment() {
        doThrow(new IllegalStateException("push down")).when(dispatcher)
                .dispatch(any(), any(), any(), anyString(), anyString(), anyString(), anyString());

        assertThatCode(() -> notifier.liked(post, fan)).doesNotThrowAnyException();
        assertThatCode(() -> notifier.commented(post, fan, comment(5L, "x"))).doesNotThrowAnyException();
    }

    @Test
    void anAuthorWhoNoLongerExistsIsSkipped() {
        when(users.findById(1L)).thenReturn(Optional.empty());

        assertThatCode(() -> notifier.liked(post, fan)).doesNotThrowAnyException();

        verify(dispatcher, never()).dispatch(any(), any(), any(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void removingAPostOrCommentClearsOnlyTheMatchingNotifications() {
        notifier.postRemoved(1L, 9L);
        notifier.commentDeleted(1L, 5L);

        verify(notifications).deleteByRelatedItemId(1L,
                List.of(NotificationType.POST_LIKE, NotificationType.POST_COMMENT), 9L);
        verify(notifications).deleteByDedupKey(1L, "POST_COMMENT:5");
    }
}
