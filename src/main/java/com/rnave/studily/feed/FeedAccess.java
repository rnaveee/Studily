package com.rnave.studily.feed;

import com.rnave.studily.activity.ActivityRepository;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.Optional;

@Component
public class FeedAccess {

    private final FeedPostRepository posts;
    private final ActivityRepository activityRepository;
    private final UserRepository users;
    private final Clock clock;

    public FeedAccess(FeedPostRepository posts, ActivityRepository activityRepository, UserRepository users,
                      Clock clock) {
        this.posts = posts;
        this.activityRepository = activityRepository;
        this.users = users;
        this.clock = clock;
    }

    public Optional<FeedPost> visiblePost(Long postId, Long viewerId) {
        return posts.findByIdAndDeletedAtIsNull(postId).filter(post -> canSee(post, viewerId));
    }

    private boolean canSee(FeedPost post, Long viewerId) {
        Long authorId = post.getUserId();
        return authorId != null && (authorId.equals(viewerId)
                || activityRepository.findFriend(viewerId, authorId, clock.instant()).isPresent()
                || (post.getVisibility() == FeedPostVisibility.PUBLIC && activeUser(authorId).isPresent()));
    }

    Optional<User> activeUser(Long userId) {
        return users.findById(userId).filter(user -> !user.isSuspendedAt(clock.instant()));
    }
}
