package com.rnave.studily.feed;

import com.rnave.studily.config.PageResponse;
import com.rnave.studily.feed.FeedDtos.CommentRequest;
import com.rnave.studily.feed.FeedDtos.FeedCommentDto;
import com.rnave.studily.feed.FeedDtos.FeedLikeDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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

@RestController
@RequestMapping("/api/feed/posts/{postId}")
public class FeedReactionController {

    private final FeedReactionService reactionService;

    public FeedReactionController(FeedReactionService reactionService) {
        this.reactionService = reactionService;
    }

    @PutMapping("/like")
    public FeedLikeDto like(@PathVariable Long postId) {
        return reactionService.like(postId);
    }

    @DeleteMapping("/like")
    public FeedLikeDto unlike(@PathVariable Long postId) {
        return reactionService.unlike(postId);
    }

    @GetMapping("/comments")
    public PageResponse<FeedCommentDto> comments(@PathVariable Long postId,
                                                 @RequestParam(required = false) Long before,
                                                 @RequestParam(defaultValue = "20") int size) {
        return reactionService.comments(postId, before, size);
    }

    @PostMapping("/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public FeedCommentDto comment(@PathVariable Long postId, @Valid @RequestBody CommentRequest body) {
        return reactionService.comment(postId, body.content());
    }

    @DeleteMapping("/comments/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@PathVariable Long postId, @PathVariable Long commentId) {
        reactionService.deleteComment(postId, commentId);
    }
}
