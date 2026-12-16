package com.rnave.studily.studyroom;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

public final class GroupBoost {

    public static final BigDecimal PER_PERSON = new BigDecimal("0.10");
    public static final BigDecimal MAX = new BigDecimal("0.40");
    private static final BigDecimal NONE = BigDecimal.ZERO.setScale(2);

    private GroupBoost() {
    }

    public record Stretch(Long userId, Instant from, Instant to) {
    }

    public static BigDecimal forPeople(long others) {
        return PER_PERSON.multiply(BigDecimal.valueOf(Math.max(0, others))).min(MAX).setScale(2, RoundingMode.HALF_UP);
    }

    public static int percentFor(long others) {
        return forPeople(others).movePointRight(2).intValueExact();
    }

    public static BigDecimal forBlock(Instant from, Instant to, Collection<Stretch> others) {
        long elapsed = Duration.between(from, to).toMillis();
        if (elapsed <= 0) {
            return NONE;
        }
        Map<Long, Long> together = new HashMap<>();
        for (Stretch other : others) {
            Instant start = other.from().isAfter(from) ? other.from() : from;
            Instant end = other.to().isBefore(to) ? other.to() : to;
            if (start.isBefore(end)) {
                together.merge(other.userId(), Duration.between(start, end).toMillis(), Long::sum);
            }
        }
        return forPeople(together.values().stream().filter(shared -> shared * 2 >= elapsed).count());
    }

    public static BigDecimal average(Collection<BigDecimal> bonuses) {
        if (bonuses.isEmpty()) {
            return NONE;
        }
        return bonuses.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(bonuses.size()), 6, RoundingMode.HALF_UP);
    }
}
