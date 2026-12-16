package com.rnave.studily.activity;

import com.rnave.studily.activity.ActivityDtos.FriendActivityDto;
import com.rnave.studily.activity.ActivityDtos.LiveSessionDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ActivityControllerTest {

    private ActivityService service;
    private ActivityController controller;

    @BeforeEach
    void setUp() {
        service = mock(ActivityService.class);
        controller = new ActivityController(service);
    }

    @Test
    void friends_returnsTheServiceListing() {
        List<FriendActivityDto> listing = List.of(mock(FriendActivityDto.class));
        when(service.friends()).thenReturn(listing);

        assertThat(controller.friends()).isSameAs(listing);
    }

    @Test
    void liveSession_passesTheFriendIdThrough() {
        LiveSessionDto dto = mock(LiveSessionDto.class);
        when(service.liveSession(7L)).thenReturn(dto);

        assertThat(controller.liveSession(7L)).isSameAs(dto);
    }
}
