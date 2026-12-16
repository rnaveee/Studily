package com.rnave.studily.studyroom;

import com.rnave.studily.studyroom.StudyRoomDtos.RoomDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomPreviewDto;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionMode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;

import java.lang.reflect.Method;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class StudyRoomControllerTest {

    private StudyRoomService service;
    private StudyRoomController controller;

    @BeforeEach
    void setUp() {
        service = mock(StudyRoomService.class);
        controller = new StudyRoomController(service);
    }

    @Test
    void create_returnsTheEntryFromTheService() {
        StartSessionRequest req = new StartSessionRequest(StudySessionMode.POMODORO, 2, null, List.of());
        RoomEntryDto entry = mock(RoomEntryDto.class);
        when(service.create(req)).thenReturn(entry);

        assertThat(controller.create(req)).isSameAs(entry);
    }

    @Test
    void create_respondsCreated() throws NoSuchMethodException {
        Method create = StudyRoomController.class.getMethod("create", StartSessionRequest.class);

        assertThat(create.getAnnotation(ResponseStatus.class).value()).isEqualTo(HttpStatus.CREATED);
        assertThat(create.getAnnotation(PostMapping.class)).isNotNull();
    }

    @Test
    void codeEndpoints_passTheRawCodeToTheService() {
        StartSessionRequest req = new StartSessionRequest(StudySessionMode.TIMER, null, 30, List.of());
        RoomPreviewDto preview = mock(RoomPreviewDto.class);
        RoomEntryDto joined = mock(RoomEntryDto.class);
        RoomDto room = mock(RoomDto.class);
        StudySessionResult left = mock(StudySessionResult.class);
        when(service.preview("abcd2345")).thenReturn(preview);
        when(service.join("abcd2345", req)).thenReturn(joined);
        when(service.room("abcd2345")).thenReturn(room);
        when(service.leave("abcd2345")).thenReturn(left);

        assertThat(controller.preview("abcd2345")).isSameAs(preview);
        assertThat(controller.join("abcd2345", req)).isSameAs(joined);
        assertThat(controller.room("abcd2345")).isSameAs(room);
        assertThat(controller.leave("abcd2345")).isSameAs(left);
        verify(service).leave("abcd2345");
    }
}
