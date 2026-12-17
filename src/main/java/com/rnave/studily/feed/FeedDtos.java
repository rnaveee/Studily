package com.rnave.studily.feed;

import com.rnave.studily.activity.ActivityRepository.FriendRow;
import com.rnave.studily.friend.FriendDtos.RelationDto;
import com.rnave.studily.friend.FriendDtos.RelationshipStatus;
import com.rnave.studily.progress.ProgressDtos.PostRewardDto;
import com.rnave.studily.user.AvatarUrls;
import com.rnave.studily.user.FlairRef;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public class FeedDtos {

    public record FeedAuthorDto(Long id, String username, String name, String avatarUrl, FlairRef flair) {

        static FeedAuthorDto from(User u, Flairs flairs) {
            return new FeedAuthorDto(u.getId(), u.getUsername(), u.getName(), AvatarUrls.of(u), flairs.refOf(u));
        }

        static FeedAuthorDto from(FriendRow f, Flairs flairs) {
            return new FeedAuthorDto(f.userId(), f.username(), f.name(),
                    AvatarUrls.of(f.userId(), f.avatarKey()), flairs.refOf(f.flairCode()));
        }
    }

    public record FeedPostDto(
            Long id,
            FeedAuthorDto user,
            Instant startedAt,
            int studiedMinutes,
            boolean hasVideo,
            boolean hasPoster,
            boolean hasPhoto,
            Integer width,
            Integer height,
            Instant createdAt,
            boolean mine,
            long likeCount,
            boolean liked,
            long commentCount,
            FeedPostVisibility visibility,
            RelationshipStatus relationship,
            Long requestId) {

        static FeedPostDto from(FeedPost p, FeedAuthorDto author, Long viewerId, FeedReactions reactions,
                                RelationDto relation) {
            return new FeedPostDto(
                    p.getId(), author, p.getStartedAt(), p.getStudiedMinutes(), p.getVideoKey() != null,
                    p.getPosterKey() != null, p.getPhotoKey() != null, p.getWidth(), p.getHeight(),
                    p.getCreatedAt(), author.id().equals(viewerId),
                    reactions.likeCount(), reactions.liked(), reactions.commentCount(),
                    p.getVisibility(), relation.status(), relation.requestId());
        }
    }

    public record VisibilityRequest(@NotNull FeedPostVisibility visibility) {
    }

    public record ShareLinkDto(String token) {
    }

    public record SharedPostDto(
            String username,
            String name,
            String avatarUrl,
            FlairRef flair,
            Instant startedAt,
            int studiedMinutes,
            boolean hasVideo,
            boolean hasPoster,
            boolean hasPhoto,
            Integer width,
            Integer height) {

        static SharedPostDto from(FeedPost p, User author, Flairs flairs) {
            return new SharedPostDto(author.getUsername(), author.getName(), AvatarUrls.of(author),
                    flairs.refOf(author), p.getStartedAt(), p.getStudiedMinutes(), p.getVideoKey() != null,
                    p.getPosterKey() != null, p.getPhotoKey() != null, p.getWidth(), p.getHeight());
        }
    }

    public record CreatedPostDto(FeedPostDto post, PostRewardDto reward) {
    }

    public record FeedReactions(long likeCount, boolean liked, long commentCount) {

        static final FeedReactions NONE = new FeedReactions(0, false, 0);
    }

    public record FeedLikeDto(long likeCount, boolean liked) {
    }

    public record CommentRequest(
            @NotBlank(message = "Write a comment first.")
            @Size(max = 500, message = "Comments can be up to 500 characters.")
            String content) {
    }

    public record FeedCommentDto(
            Long id,
            FeedAuthorDto user,
            String content,
            Instant createdAt,
            boolean mine,
            boolean canDelete) {

        static FeedCommentDto from(FeedComment c, User author, FeedPost post, Long viewerId, Flairs flairs) {
            boolean mine = c.getUserId().equals(viewerId);
            return new FeedCommentDto(c.getId(), FeedAuthorDto.from(author, flairs), c.getContent(),
                    c.getCreatedAt(), mine, mine || post.getUserId().equals(viewerId));
        }
    }
}
