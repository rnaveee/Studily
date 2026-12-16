package com.rnave.studily.studyroom;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.HashSet;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class RoomCodesTest {

    @Test
    void next_isEightCharactersFromTheUnambiguousAlphabet() {
        for (int i = 0; i < 500; i++) {
            assertThat(RoomCodes.next()).hasSize(8).matches("[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}");
        }
    }

    @Test
    void alphabet_leavesOutLookAlikeCharacters() {
        assertThat(RoomCodes.ALPHABET).doesNotContain("0", "1", "O", "I", "L");
    }

    @Test
    void next_doesNotRepeatInAThousandDraws() {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 1000; i++) {
            seen.add(RoomCodes.next());
        }

        assertThat(seen).hasSize(1000);
    }

    @Test
    void parse_ignoresCaseAndSurroundingSpaces() {
        assertThat(RoomCodes.parse("  abcd2345 ")).contains("ABCD2345");
        assertThat(RoomCodes.parse("AbCd2345")).contains("ABCD2345");
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"   ", "ABCD234", "ABCD23456", "ABCD 345", "ABCD-345", "ABCD2340", "ABCDI345", "abcdl345"})
    void parse_rejectsAnythingThatCouldNotBeACode(String raw) {
        assertThat(RoomCodes.parse(raw)).isEmpty();
    }
}
