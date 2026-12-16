package com.rnave.studily.studyroom;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class StudyRoomSweeper {

    private static final Logger log = LoggerFactory.getLogger(StudyRoomSweeper.class);

    private final StudyRoomService service;

    public StudyRoomSweeper(StudyRoomService service) {
        this.service = service;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    public void sweep() {
        try {
            service.closeFinished();
        } catch (RuntimeException e) {
            log.warn("Failed to close finished study rooms: {}", e.getMessage());
        }
    }
}
