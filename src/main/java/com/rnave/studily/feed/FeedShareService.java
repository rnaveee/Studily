package com.rnave.studily.feed;

import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedDtos.ShareLinkDto;
import com.rnave.studily.feed.FeedDtos.SharedPostDto;
import com.rnave.studily.feed.FeedMediaKind.StoredMedia;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import com.rnave.studily.user.UserTimeZones;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.Optional;

@Service
public class FeedShareService {

    private static final int TOKEN_BYTES = 32;
    private static final String NOT_FOUND = "Post not found";

    private final SecureRandom random = new SecureRandom();
    private final FeedPostRepository posts;
    private final UserRepository users;
    private final CurrentUser currentUser;
    private final Flairs flairs;
    private final UserTimeZones timeZones;
    private final Clock clock;

    public FeedShareService(FeedPostRepository posts, UserRepository users, CurrentUser currentUser,
                            Flairs flairs, UserTimeZones timeZones, Clock clock) {
        this.posts = posts;
        this.users = users;
        this.currentUser = currentUser;
        this.flairs = flairs;
        this.timeZones = timeZones;
        this.clock = clock;
    }

    @Transactional
    public ShareLinkDto share(Long postId) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        if (posts.share(postId, currentUser.id(), token) == 0) {
            throw new NotFoundException(NOT_FOUND);
        }
        return posts.findById(postId)
                .map(post -> new ShareLinkDto(post.getShareToken()))
                .orElseThrow(() -> new NotFoundException(NOT_FOUND));
    }

    public void unshare(Long postId) {
        if (posts.unshare(postId, currentUser.id()) == 0) {
            throw new NotFoundException(NOT_FOUND);
        }
    }

    @Transactional(readOnly = true)
    public SharedPostDto shared(String token) {
        FeedPost post = sharedPost(token);
        return SharedPostDto.from(post, author(post), flairs);
    }

    @Transactional(readOnly = true)
    public StoredMedia media(String token, FeedMediaKind kind) {
        FeedPost post = sharedPost(token);
        author(post);
        return kind.of(post).orElseThrow(() -> new NotFoundException(NOT_FOUND));
    }

    @Transactional(readOnly = true)
    public Optional<SharedPostPreview> preview(String token) {
        return posts.findByShareTokenAndDeletedAtIsNull(token)
                .flatMap(post -> activeAuthor(post).map(author -> preview(post, author)));
    }

    private SharedPostPreview preview(FeedPost post, User author) {
        String name = author.getName() == null || author.getName().isBlank() ? author.getUsername() : author.getName();
        FeedMediaKind image = post.getPosterKey() != null ? FeedMediaKind.POSTER
                : post.getPhotoKey() != null ? FeedMediaKind.PHOTO : null;
        return new SharedPostPreview(name, post.getStartedAt().atZone(timeZones.zoneFor(author)),
                post.getStudiedMinutes(), post.getVideoKey() != null, image, post.getWidth(), post.getHeight());
    }

    private FeedPost sharedPost(String token) {
        return posts.findByShareTokenAndDeletedAtIsNull(token)
                .orElseThrow(() -> new NotFoundException(NOT_FOUND));
    }

    private User author(FeedPost post) {
        return activeAuthor(post).orElseThrow(() -> new NotFoundException(NOT_FOUND));
    }

    private Optional<User> activeAuthor(FeedPost post) {
        return Optional.ofNullable(post.getUserId())
                .flatMap(users::findById)
                .filter(user -> !user.isSuspendedAt(clock.instant()));
    }
}
