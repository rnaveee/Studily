package com.rnave.studily.studyroom;

import com.rnave.studily.progress.ProgressDtos.ChestDto;
import com.rnave.studily.progress.XpSource;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class StudyRoomXpTest extends StudyRoomIntegrationTest {

    private static final int BLOCK = 25 * 60;

    @Test
    void confirmedBlock_earnsTheBoostOnTopOfTheBaseXp() {
        User caller = newUser("caller");
        RoomEntryDto entry = create(caller, 1);
        for (User other : newUsers("other", 4)) {
            join(other, entry.room().code(), 1);
        }
        at(BLOCK);

        StudySessionResult result = checkin(caller, entry.session().id());

        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isEqualTo(84);
        assertThat(result.session().xpAwarded()).isEqualTo(84);
    }

    @Test
    void partialBlock_earnsTheBoostOnTopOfTheBaseXp() {
        User caller = newUser("caller");
        User other = newUser("other");
        RoomEntryDto entry = create(caller, 1);
        join(other, entry.room().code(), 1);
        at(15 * 60);

        leave(caller, entry.room().code());

        assertThat(xp(caller, XpSource.STUDY_PARTIAL)).isEqualTo(33);
        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.10");
    }

    @Test
    void studyComplete_usesTheAverageBoostOfTheConfirmedBlocks() {
        User caller = newUser("caller");
        User first = newUser("first");
        RoomEntryDto entry = create(caller, 2);
        String code = entry.room().code();
        join(first, code, 1);
        at(BLOCK);
        checkin(caller, entry.session().id());
        at(30 * 60);
        for (User other : newUsers("later", 3)) {
            join(other, code, 1);
        }
        at(55 * 60);

        checkin(caller, entry.session().id());

        assertThat(groupBonus(entry.session().id(), 1)).isEqualByComparingTo("0.10");
        assertThat(groupBonus(entry.session().id(), 2)).isEqualByComparingTo("0.30");
        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isEqualTo(66 + 78);
        assertThat(xp(caller, XpSource.STUDY_COMPLETE)).isEqualTo(48);
    }

    @Test
    void studyComplete_withoutAnyBoostIsTheUsualForty() {
        User caller = newUser("caller");
        RoomEntryDto entry = create(caller, 2);
        at(BLOCK);
        checkin(caller, entry.session().id());
        at(55 * 60);

        checkin(caller, entry.session().id());

        assertThat(xp(caller, XpSource.STUDY_COMPLETE)).isEqualTo(40);
    }

    @Test
    void boost_isAddedToTheFrozenStreakMultiplier() {
        User caller = newUser("caller");
        streak(caller, 3, LocalDate.of(2026, 12, 14));
        RoomEntryDto entry = create(caller, 1);
        join(newUser("a"), entry.room().code(), 1);
        join(newUser("b"), entry.room().code(), 1);
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(entry.session().multiplier()).isEqualTo(1.2);
        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isEqualTo(84);
    }

    @Test
    void boost_stillFollowsTheDailyCurve() {
        User caller = newUser("caller");
        earlierMinutesToday(caller, 230);
        RoomEntryDto entry = create(caller, 1);
        join(newUser("other"), entry.room().code(), 1);
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isEqualTo(46);
    }

    @Test
    void boost_earnsNothingOnceTheDayIsPastSixHours() {
        User caller = newUser("caller");
        earlierMinutesToday(caller, 360);
        RoomEntryDto entry = create(caller, 1);
        for (User other : newUsers("other", 4)) {
            join(other, entry.room().code(), 1);
        }
        at(BLOCK);

        StudySessionResult result = checkin(caller, entry.session().id());

        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isZero();
        assertThat(result.session().creditedMinutes()).isEqualTo(25);
    }

    @Test
    void tasks_arePaidTheirUsualFiveXpEvenInABoostedSession() {
        User caller = newUser("caller");
        RoomEntryDto entry = create(caller, 2, "read", "write");
        for (User other : newUsers("other", 4)) {
            join(other, entry.room().code(), 2);
        }
        at(10 * 60);
        as(caller);
        entry.session().tasks().forEach(t -> sessions.updateTask(entry.session().id(), t.id(), true, null));
        at(BLOCK);

        checkin(caller, entry.session().id());

        assertThat(xp(caller, XpSource.STUDY_TASK)).isEqualTo(10);
        assertThat(xp(caller, XpSource.STUDY_BLOCK)).isEqualTo(84);
    }

    @Test
    void coinsAndChests_matchASoloSessionOfTheSameLength() {
        User boosted = newUser("boosted");
        User solo = newUser("solo");
        RoomEntryDto entry = create(boosted, 1);
        for (User other : newUsers("other", 4)) {
            join(other, entry.room().code(), 1);
        }
        as(solo);
        StudySessionDto alone = sessions.start(pomodoro(1));
        at(BLOCK);

        StudySessionResult together = checkin(boosted, entry.session().id());
        StudySessionResult apart = checkin(solo, alone.id());

        assertThat(together.delta().xpGained()).isGreaterThan(apart.delta().xpGained());
        assertThat(together.delta().coinsGained()).isEqualTo(apart.delta().coinsGained());
        assertThat(together.delta().chests()).extracting(ChestDto::tier)
                .containsExactlyElementsOf(apart.delta().chests().stream().map(ChestDto::tier).toList());
        assertThat(together.delta().chests()).hasSize(1);
    }

    @Test
    void soloSession_earnsExactlyWhatItAlwaysDid() {
        User solo = newUser("solo");
        as(solo);
        StudySessionDto session = sessions.start(pomodoro(2));
        at(BLOCK);
        StudySessionResult first = checkin(solo, session.id());
        at(55 * 60);

        StudySessionResult second = checkin(solo, session.id());

        assertThat(first.delta().xpGained()).isEqualTo(60);
        assertThat(second.delta().xpGained()).isEqualTo(60 + 40);
        assertThat(groupBonus(session.id(), 1)).isEqualByComparingTo("0.00");
        assertThat(groupBonus(session.id(), 2)).isEqualByComparingTo("0.00");
        assertThat(session.roomCode()).isNull();
    }

    @Test
    void soloSession_endedEarlyEarnsTheUsualPartialXp() {
        User solo = newUser("solo");
        as(solo);
        StudySessionDto session = sessions.start(pomodoro(1));
        at(15 * 60);

        StudySessionResult result = sessions.end(session.id());

        assertThat(result.delta().xpGained()).isEqualTo(30);
    }

    @Test
    void soloSession_isNotBoostedByARoomRunningAtTheSameTime() {
        User solo = newUser("solo");
        RoomEntryDto entry = create(newUser("host"), 1);
        for (User other : newUsers("other", 4)) {
            join(other, entry.room().code(), 1);
        }
        as(solo);
        StudySessionDto session = sessions.start(pomodoro(1));
        at(BLOCK);

        StudySessionResult result = checkin(solo, session.id());

        assertThat(result.delta().xpGained()).isEqualTo(60);
    }
}
