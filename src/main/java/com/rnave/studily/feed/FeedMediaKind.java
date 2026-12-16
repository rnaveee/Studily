package com.rnave.studily.feed;

import java.util.Optional;

public enum FeedMediaKind {
    VIDEO,
    POSTER,
    PHOTO;

    public Optional<StoredMedia> of(FeedPost post) {
        return switch (this) {
            case VIDEO -> stored(post.getVideoKey(), post.getVideoType(), post.getVideoBytes());
            case POSTER -> stored(post.getPosterKey(), post.getPosterType(), post.getPosterBytes());
            case PHOTO -> stored(post.getPhotoKey(), post.getPhotoType(), post.getPhotoBytes());
        };
    }

    private static Optional<StoredMedia> stored(String key, String contentType, Long bytes) {
        return key == null ? Optional.empty() : Optional.of(new StoredMedia(key, contentType, bytes));
    }

    public record StoredMedia(String key, String contentType, long bytes) {
    }
}
