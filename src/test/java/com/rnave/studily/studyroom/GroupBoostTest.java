package com.rnave.studily.studyroom;

import com.rnave.studily.studyroom.GroupBoost.Stretch;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;

class GroupBoostTest {

    private static final Instant T0 = Instant.parse("2026-12-15T17:00:00Z");

    private static Instant at(long seconds) {
        return T0.plusSeconds(seconds);
    }

    private static Stretch stretch(long userId, long from, long to) {
        return new Stretch(userId, at(from), at(to));
    }

    @ParameterizedTest
    @CsvSource({"0,0.00", "1,0.10", "2,0.20", "4,0.40", "5,0.40", "9,0.40"})
    void forBlock_addsTenPercentPerPersonUpToForty(int people, BigDecimal expected) {
        List<Stretch> others = LongStream.range(0, people).mapToObj(id -> stretch(id, -60, 1500)).toList();

        assertThat(GroupBoost.forBlock(at(0), at(1500), others)).isEqualTo(expected);
    }

    @Test
    void forBlock_needsHalfOfTheElapsedTime() {
        assertThat(GroupBoost.forBlock(at(0), at(1500), List.of(stretch(2, 750, 2250)))).isEqualTo("0.10");
        assertThat(GroupBoost.forBlock(at(0), at(1500), List.of(stretch(2, 751, 2251)))).isEqualTo("0.00");
    }

    @Test
    void forBlock_addsUpOnePersonsBlocksAndCountsThemOnce() {
        List<Stretch> split = List.of(stretch(2, -1000, 500), stretch(2, 800, 2300));

        assertThat(GroupBoost.forBlock(at(0), at(1500), split)).isEqualTo("0.10");
    }

    @Test
    void forBlock_withNothingElapsed_isZero() {
        assertThat(GroupBoost.forBlock(T0, T0, List.of(stretch(2, -60, 60)))).isEqualTo("0.00");
        assertThat(GroupBoost.forBlock(T0, T0.minus(Duration.ofMinutes(1)), List.of())).isEqualTo("0.00");
    }

    @Test
    void average_isZeroWithoutBlocks() {
        assertThat(GroupBoost.average(List.of())).isEqualByComparingTo("0");
        assertThat(GroupBoost.average(List.of(new BigDecimal("0.10"), new BigDecimal("0.40"))))
                .isEqualByComparingTo("0.25");
    }
}
