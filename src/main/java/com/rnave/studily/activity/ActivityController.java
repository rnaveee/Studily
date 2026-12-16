package com.rnave.studily.activity;

import com.rnave.studily.activity.ActivityDtos.FriendActivityDto;
import com.rnave.studily.activity.ActivityDtos.LiveSessionDto;
import com.rnave.studily.activity.ActivityDtos.PastSessionDto;
import com.rnave.studily.config.PageResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/activity")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    @GetMapping("/friends")
    public List<FriendActivityDto> friends() {
        return activityService.friends();
    }

    @GetMapping("/friends/{userId}/session")
    public LiveSessionDto liveSession(@PathVariable Long userId) {
        return activityService.liveSession(userId);
    }

    @GetMapping("/friends/{userId}/sessions")
    public PageResponse<PastSessionDto> pastSessions(@PathVariable Long userId,
                                                     @RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "5") int size) {
        return activityService.pastSessions(userId, page, size);
    }
}
