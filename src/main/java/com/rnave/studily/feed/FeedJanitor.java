package com.rnave.studily.feed;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class FeedJanitor {

    private final FeedPostRepository posts;

    public FeedJanitor(FeedPostRepository posts) {
        this.posts = posts;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    void sweep() {
        posts.purgeHidden();
    }
}
