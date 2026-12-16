package com.rnave.studily.studyroom;

import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class StudyRoomBoostTest extends StudyRoomIntegrationTest {

    private static final int BLOCK = 25 * 60;

    @ParameterizedTest
    @CsvSource({"0,0.00,60", "1,0.10,66", "3,0.30,78", "4,0.40,84", "9,0.40,84"})
    void checkin_addsTenPercentPerOtherPersonStudyingUpToForty(int others, BigDecimal bonus, int xp) {
        User caller = newUser("caller");
        RoomEntryDto entry = create(caller, 1);
        for (User other : newUsers("other", others)) {
            join(other, entry.room().code(), 1);
        }
        at(BLOCK);

        StudySessionResult result = checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo(bonus);
        assertThat(result.delta().xpGained()).isEqualTo(xp);
    }

    @ParameterizedTest
    @CsvSource({"749,0.10", "750,0.10", "751,0.00"})
    void checkin_needsTheOtherPersonThereForAtLeastHalfTheBlock(int joinedAfterSeconds, BigDecimal bonus) {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        at(joinedAfterSeconds);
        join(other, entry.room().code(), 1);
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo(bonus);
    }

    @Test
    void checkin_countsSeveralShortBlocksFromOnePersonOnce() {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        String code = entry.room().code();
        join(other, code, 1);
        at(600);
        leave(other, code);
        at(1020);
        join(other, code, 1);
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.10");
    }

    @Test
    void checkin_ignoresMembersOfOtherRooms() {
        User caller = newUser("caller");
        User stranger = newUser("stranger");
        RoomEntryDto entry = create(caller, 1);
        create(stranger, 1);
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.00");
    }

    @Test
    void checkin_ignoresSomeoneStudyingAloneAtTheSameTime() {
        User caller = newUser("caller");
        User solo = newUser("solo");
        RoomEntryDto entry = create(caller, 1);
        as(solo);
        sessions.start(pomodoro(1));
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.00");
    }

    @Test
    void checkin_ignoresAMemberWhoPausedTheirTimer() {
        User caller = newUser("caller");
        User idle = newUser("idle");
        RoomEntryDto entry = create(caller, 1);
        StudySessionDto theirs = join(idle, entry.room().code(), 1).session();
        at(600);
        as(idle);
        sessions.pause(theirs.id());
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.00");
    }

    @Test
    void checkin_countsAMemberStillInsideTheirCheckinWindow() {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        join(other, entry.room().code(), 1);
        at(BLOCK + 9 * 60);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.10");
    }

    @Test
    void checkin_ignoresAMemberWhoseCheckinWindowHasPassed() {
        User other = newUser("other");
        User caller = newUser("caller");
        RoomEntryDto theirs = create(other, 1);
        at(12 * 60);
        StudySessionDto mine = join(caller, theirs.room().code(), 1).session();
        at(36 * 60);

        checkin(caller, mine.id());

        assertThat(groupBonus(mine.id(), 1)).isEqualByComparingTo("0.00");
    }

    @Test
    void checkin_stillCountsAMemberWhoseWindowIsOpenWithTheSameOverlap() {
        User other = newUser("other");
        User caller = newUser("caller");
        at(2 * 60);
        RoomEntryDto theirs = create(other, 1);
        at(12 * 60);
        StudySessionDto mine = join(caller, theirs.room().code(), 1).session();
        at(36 * 60);

        checkin(caller, mine.id());

        assertThat(groupBonus(mine.id(), 1)).isEqualByComparingTo("0.10");
    }

    @Test
    void checkin_ignoresAMemberWhoMissedTheirCheckin() {
        User other = newUser("other");
        User caller = newUser("caller");
        RoomEntryDto theirs = create(other, 1);
        at(12 * 60);
        StudySessionDto mine = join(caller, theirs.room().code(), 1).session();
        at(36 * 60);
        sweep();
        assertThat(sessionRepository.findById(theirs.session().id()).orElseThrow().getStatus())
                .isEqualTo(StudySessionStatus.EXPIRED);

        checkin(caller, mine.id());

        assertThat(groupBonus(mine.id(), 1)).isEqualByComparingTo("0.00");
    }

    @Test
    void checkin_countsSomeoneWhoAlreadyConfirmedTheirBlock() {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        StudySessionDto theirs = join(other, entry.room().code(), 1).session();
        at(BLOCK);
        checkin(other, theirs.id());
        at(BLOCK + 1);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.10");
    }

    @ParameterizedTest
    @CsvSource({"660,0.00", "900,0.10"})
    void checkin_countsAnEndedPartialBlockOnlyForTheTimeItWasStudied(int leftAfterSeconds, BigDecimal bonus) {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        join(other, entry.room().code(), 1);
        at(leftAfterSeconds);
        leave(other, entry.room().code());
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo(bonus);
    }
}
