package com.rnave.studily.feed;

import com.rnave.studily.config.PageResponse;
import com.rnave.studily.feed.FeedDtos.CreatedPostDto;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.feed.FeedDtos.ShareLinkDto;
import com.rnave.studily.feed.FeedDtos.VisibilityRequest;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/feed/posts")
public class FeedController {

    private final FeedService feedService;
    private final FeedMediaResponses mediaResponses;
    private final FeedShareService shareService;

    public FeedController(FeedService feedService, FeedMediaResponses mediaResponses,
                          FeedShareService shareService) {
        this.feedService = feedService;
        this.mediaResponses = mediaResponses;
        this.shareService = shareService;
    }

    @GetMapping
    public PageResponse<FeedPostDto> page(@RequestParam(required = false) Long userId,
                                          @RequestParam(required = false) Long before,
                                          @RequestParam(defaultValue = "12") int size) {
        return feedService.page(userId, before, size);
    }

    @GetMapping("/{id}")
    public FeedPostDto get(@PathVariable Long id) {
        return feedService.get(id);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedPostDto create(@RequestParam Long sessionId,
                                 @RequestParam(defaultValue = "FRIENDS") FeedPostVisibility visibility,
                                 @RequestParam(required = false) MultipartFile video,
                                 @RequestParam(required = false) MultipartFile poster,
                                 @RequestParam(required = false) MultipartFile photo) {
        return feedService.create(sessionId, visibility, video, poster, photo);
    }

    @PutMapping("/{id}/visibility")
    public FeedPostDto setVisibility(@PathVariable Long id, @Valid @RequestBody VisibilityRequest body) {
        return feedService.setVisibility(id, body.visibility());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        feedService.delete(id);
    }

    @PostMapping("/{id}/share")
    public ShareLinkDto share(@PathVariable Long id) {
        return shareService.share(id);
    }

    @DeleteMapping("/{id}/share")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unshare(@PathVariable Long id) {
        shareService.unshare(id);
    }

    @GetMapping("/{id}/video")
    public ResponseEntity<Resource> video(@PathVariable Long id) {
        return mediaResponses.of(feedService.media(id, FeedMediaKind.VIDEO));
    }

    @GetMapping("/{id}/poster")
    public ResponseEntity<Resource> poster(@PathVariable Long id) {
        return mediaResponses.of(feedService.media(id, FeedMediaKind.POSTER));
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<Resource> photo(@PathVariable Long id) {
        return mediaResponses.of(feedService.media(id, FeedMediaKind.PHOTO));
    }
}
