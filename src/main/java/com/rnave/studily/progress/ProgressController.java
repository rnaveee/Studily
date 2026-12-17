package com.rnave.studily.progress;

import com.rnave.studily.progress.ProgressDtos.PostingProgressDto;
import com.rnave.studily.progress.ProgressDtos.ProgressDto;
import com.rnave.studily.progress.ProgressDtos.PublicProgressDto;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ProgressController {

    private final ProgressService progressService;
    private final PostRewardService postRewardService;

    public ProgressController(ProgressService progressService, PostRewardService postRewardService) {
        this.progressService = progressService;
        this.postRewardService = postRewardService;
    }

    @GetMapping("/api/progress/me")
    public ProgressDto me() {
        return progressService.me();
    }

    @GetMapping("/api/progress/posting")
    public PostingProgressDto posting() {
        return postRewardService.mine();
    }

    @GetMapping("/api/users/{id}/progress")
    public PublicProgressDto forUser(@PathVariable Long id) {
        return progressService.publicFor(id);
    }
}
