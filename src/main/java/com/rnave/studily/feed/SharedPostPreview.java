package com.rnave.studily.feed;

import java.time.ZonedDateTime;

public record SharedPostPreview(
        String author,
        ZonedDateTime startedAt,
        int studiedMinutes,
        boolean hasVideo,
        FeedMediaKind image,
        Integer width,
        Integer height) {
}
