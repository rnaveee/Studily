package com.rnave.studily.feed;

import com.rnave.studily.notification.NotificationDispatcher;
import com.rnave.studily.notification.NotificationPrefsService;
import com.rnave.studily.notification.NotificationRepository;
import com.rnave.studily.notification.NotificationType;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class FeedNotifier {

    private static final Logger log = LoggerFactory.getLogger(FeedNotifier.class);
    private static final int MAX_NAME = 80;
    private static final int MAX_PREVIEW = 140;
    private static final List<NotificationType> TYPES =
            List.of(NotificationType.POST_LIKE, NotificationType.POST_COMMENT);

    private final NotificationDispatcher dispatcher;
    private final NotificationRepository notifications;
    private final NotificationPrefsService prefs;
    private final UserRepository users;

    public FeedNotifier(NotificationDispatcher dispatcher, NotificationRepository notifications,
                        NotificationPrefsService prefs, UserRepository users) {
        this.dispatcher = dispatcher;
        this.notifications = notifications;
        this.prefs = prefs;
        this.users = users;
    }

    public void liked(FeedPost post, User by) {
        notifyAuthor(post, by, NotificationType.POST_LIKE, "POST_LIKE:" + post.getId() + ":" + by.getId(),
                " liked your post", "Your " + post.getStudiedMinutes() + " minute study session");
    }

    public void commented(FeedPost post, User by, FeedComment comment) {
        notifyAuthor(post, by, NotificationType.POST_COMMENT, commentKey(comment.getId()),
                " commented on your post", shorten(comment.getContent(), MAX_PREVIEW));
    }

    public void commentDeleted(Long authorId, Long commentId) {
        notifications.deleteByDedupKey(authorId, commentKey(commentId));
    }

    public void postRemoved(Long authorId, Long postId) {
        notifications.deleteByRelatedItemId(authorId, TYPES, postId);
    }

    private void notifyAuthor(FeedPost post, User by, NotificationType type, String dedupKey,
                              String action, String body) {
        Long authorId = post.getUserId();
        if (authorId.equals(by.getId())) {
            return;
        }
        try {
            if (!prefs.prefsFor(authorId).isSocialFeed()) {
                return;
            }
            String name = by.getName() == null || by.getName().isBlank() ? by.getUsername() : by.getName();
            users.findById(authorId).ifPresent(author -> dispatcher.dispatch(author, type, post.getId(), dedupKey,
                    shorten(name, MAX_NAME) + action, body, "/social?post=" + post.getId()));
        } catch (RuntimeException e) {
            log.error("Could not send {} notification for post {}", type, post.getId(), e);
        }
    }

    private static String commentKey(Long commentId) {
        return "POST_COMMENT:" + commentId;
    }

    private static String shorten(String text, int max) {
        if (text.codePointCount(0, text.length()) <= max) {
            return text;
        }
        return text.substring(0, text.offsetByCodePoints(0, max - 3)).stripTrailing() + "...";
    }
}
