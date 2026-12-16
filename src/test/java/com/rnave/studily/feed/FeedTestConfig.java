package com.rnave.studily.feed;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration
class FeedTestConfig {

    @Bean
    @Primary
    MutableClock testClock() {
        return new MutableClock(FeedIntegrationTest.T0);
    }

    @Bean
    @Primary
    FakeStorage fakeStorage() {
        return new FakeStorage();
    }
}
