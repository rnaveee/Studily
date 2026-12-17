package com.rnave.studily.friend;

import com.rnave.studily.user.AvatarUrls;
import com.rnave.studily.user.FlairRef;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;

import java.time.Instant;

public class FriendDtos {

    public enum RelationshipStatus {
        SELF,
        NONE,
        FRIENDS,
        OUTGOING_PENDING,
        INCOMING_PENDING
    }

    public record PublicUserDto(
            Long id,
            String username,
            String name,
            String school,
            Integer year,
            String major,
            String bio,
            String avatarUrl,
            FlairRef flair) {

        public static PublicUserDto from(User u, Flairs flairs) {
            return new PublicUserDto(
                    u.getId(), u.getUsername(), u.getName(), u.getSchool(),
                    u.getYear(), u.getMajor(), u.getBio(), AvatarUrls.of(u), flairs.refOf(u));
        }
    }

    public record FriendRequestDto(
            Long id,
            PublicUserDto user,
            FriendRequestStatus status,
            Instant createdAt,
            Instant respondedAt) {
    }

    public record RelationshipDto(
            PublicUserDto user,
            RelationshipStatus status,
            Long requestId) {
    }

    public record RelationDto(RelationshipStatus status, Long requestId) {

        public static final RelationDto SELF = new RelationDto(RelationshipStatus.SELF, null);
        public static final RelationDto NONE = new RelationDto(RelationshipStatus.NONE, null);

        public static RelationDto of(FriendRequest relation, Long viewerId) {
            if (relation == null) {
                return NONE;
            }
            RelationshipStatus status;
            if (relation.getStatus() == FriendRequestStatus.ACCEPTED) {
                status = RelationshipStatus.FRIENDS;
            } else if (relation.getRequester().getId().equals(viewerId)) {
                status = RelationshipStatus.OUTGOING_PENDING;
            } else {
                status = RelationshipStatus.INCOMING_PENDING;
            }
            return new RelationDto(status, relation.getId());
        }
    }
}
