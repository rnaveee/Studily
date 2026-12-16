package com.rnave.studily.studyroom;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration
class RoomTestConfig {

    @Bean
    @Primary
    MutableClock testClock() {
        return new MutableClock(StudyRoomIntegrationTest.T0);
    }
}
