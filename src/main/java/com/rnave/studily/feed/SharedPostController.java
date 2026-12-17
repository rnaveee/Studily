package com.rnave.studily.feed;

import com.rnave.studily.feed.FeedDtos.SharedPostDto;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/posts/{token}")
public class SharedPostController {

    private final FeedShareService shareService;
    private final FeedMediaResponses mediaResponses;

    public SharedPostController(FeedShareService shareService, FeedMediaResponses mediaResponses) {
        this.shareService = shareService;
        this.mediaResponses = mediaResponses;
    }

    @GetMapping
    public SharedPostDto get(@PathVariable String token) {
        return shareService.shared(token);
    }

    @GetMapping("/video")
    public ResponseEntity<Resource> video(@PathVariable String token) {
        return mediaResponses.of(shareService.media(token, FeedMediaKind.VIDEO));
    }

    @GetMapping("/poster")
    public ResponseEntity<Resource> poster(@PathVariable String token) {
        return mediaResponses.of(shareService.media(token, FeedMediaKind.POSTER));
    }

    @GetMapping("/photo")
    public ResponseEntity<Resource> photo(@PathVariable String token) {
        return mediaResponses.of(shareService.media(token, FeedMediaKind.PHOTO));
    }
}
