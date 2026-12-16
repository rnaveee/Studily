package com.rnave.studily.studyroom;

import com.rnave.studily.studyroom.StudyRoomDtos.RoomDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomPreviewDto;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/study-rooms")
public class StudyRoomController {

    private final StudyRoomService studyRoomService;

    public StudyRoomController(StudyRoomService studyRoomService) {
        this.studyRoomService = studyRoomService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomEntryDto create(@Valid @RequestBody StartSessionRequest req) {
        return studyRoomService.create(req);
    }

    @GetMapping("/{code}/preview")
    public RoomPreviewDto preview(@PathVariable String code) {
        return studyRoomService.preview(code);
    }

    @PostMapping("/{code}/join")
    public RoomEntryDto join(@PathVariable String code, @Valid @RequestBody StartSessionRequest req) {
        return studyRoomService.join(code, req);
    }

    @GetMapping("/{code}")
    public RoomDto room(@PathVariable String code) {
        return studyRoomService.room(code);
    }

    @PostMapping("/{code}/leave")
    public StudySessionResult leave(@PathVariable String code) {
        return studyRoomService.leave(code);
    }
}
