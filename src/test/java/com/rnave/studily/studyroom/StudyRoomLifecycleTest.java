package com.rnave.studily.studyroom;

import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.ConflictException;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.TooManyRequestsException;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomPreviewDto;
import com.rnave.studily.studysession.StudySessionDtos.StartSessionRequest;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionResult;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StudyRoomLifecycleTest extends StudyRoomIntegrationTest {

    @Test
    void create_startsTheCreatorsSessionInANewRoom() {
        User host = newUser("host");

        RoomEntryDto entry = create(host, 3, "read");

        assertThat(entry.room().code()).hasSize(8).matches("[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}");
        assertThat(entry.session().roomCode()).isEqualTo(entry.room().code());
        assertThat(entry.session().status()).isEqualTo(StudySessionStatus.ACTIVE);
        assertThat(entry.session().plannedBlocks()).isEqualTo(3);
        assertThat(entry.room().closed()).isFalse();
        assertThat(entry.room().boostPercent()).isZero();
        assertThat(entry.room().members()).singleElement().satisfies(m -> {
            assertThat(m.userId()).isEqualTo(host.getId());
            assertThat(m.studying()).isTrue();
            assertThat(m.inRoom()).isTrue();
            assertThat(m.session().tasks()).extracting(t -> t.text()).containsExactly("read");
        });
        assertThat(roomRepository.findByCode(entry.room().code()).orElseThrow().getHost().getId())
                .isEqualTo(host.getId());
    }

    @Test
    void create_whileASessionIsRunning_isRefusedWithoutLeavingARoomBehind() {
        User host = newUser("host");
        as(host);
        sessions.start(pomodoro(1));
        long before = roomRepository.count();

        assertThatThrownBy(() -> rooms.create(pomodoro(1)))
                .isInstanceOf(ConflictException.class).hasMessage("You already have a study session running");

        assertThat(roomRepository.count()).isEqualTo(before);
    }

    @Test
    void create_withAnInvalidPlan_isRefused() {
        as(newUser("host"));

        assertThatThrownBy(() -> rooms.create(new StartSessionRequest(StudySessionMode.POMODORO, 0, null, List.of())))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> rooms.create(new StartSessionRequest(StudySessionMode.TIMER, null, 45, List.of())))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void preview_showsTheRoomToSomeoneWhoHasNotJoined() {
        User host = newUser("host");
        User visitor = newUser("visitor");
        RoomEntryDto entry = create(host, 4);
        as(visitor);

        RoomPreviewDto preview = rooms.preview(entry.room().code());

        assertThat(preview.code()).isEqualTo(entry.room().code());
        assertThat(preview.hostName()).isEqualTo(host.getName());
        assertThat(preview.mode()).isEqualTo(StudySessionMode.POMODORO);
        assertThat(preview.plannedBlocks()).isEqualTo(4);
        assertThat(preview.studying()).isEqualTo(1);
        assertThat(preview.members()).extracting(m -> m.username()).containsExactly(host.getUsername());
        assertThat(preview.full()).isFalse();
        assertThat(preview.closed()).isFalse();
        assertThat(preview.member()).isFalse();
    }

    @Test
    void preview_flagsAMemberAndDoesNotJoinAnyone() {
        User host = newUser("host");
        User visitor = newUser("visitor");
        RoomEntryDto entry = create(host, 1);

        as(host);
        assertThat(rooms.preview(entry.room().code()).member()).isTrue();
        as(visitor);
        rooms.preview(entry.room().code());

        assertThat(memberRepository.findCurrentUserIds(roomRepository.findByCode(entry.room().code())
                .orElseThrow().getId())).containsExactly(host.getId());
    }

    @Test
    void preview_listsOnlyThoseStillInTheRoom() {
        User host = newUser("host");
        User gone = newUser("gone");
        RoomEntryDto entry = create(host, 1);
        join(gone, entry.room().code(), 1);
        leave(gone, entry.room().code());
        as(newUser("visitor"));

        RoomPreviewDto preview = rooms.preview(entry.room().code());

        assertThat(preview.members()).extracting(m -> m.username()).containsExactly(host.getUsername());
        assertThat(preview.studying()).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {"ABCD2345", "", "   ", "SHORT", "WAYTOOLONGCODE", "0OIL1111", "ABCD-234"})
    void unknownOrMalformedCode_isNotFoundEverywhere(String code) {
        as(newUser("visitor"));
        StartSessionRequest req = pomodoro(1);

        assertThatThrownBy(() -> rooms.preview(code)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> rooms.join(code, req)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> rooms.room(code)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> rooms.leave(code)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void code_isMatchedWithoutRegardToCaseOrSurroundingSpaces() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        String sloppy = "  " + entry.room().code().toLowerCase() + " ";

        as(guest);
        assertThat(rooms.preview(sloppy).code()).isEqualTo(entry.room().code());
        RoomEntryDto joined = rooms.join(sloppy, pomodoro(1));
        assertThat(joined.room().code()).isEqualTo(entry.room().code());
        assertThat(rooms.room(sloppy).members()).hasSize(2);
        assertThat(rooms.leave(sloppy).session().status()).isEqualTo(StudySessionStatus.ENDED);
    }

    @Test
    void join_addsTheMemberAndShowsThemTheBoostFromOthers() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2);

        RoomEntryDto joined = join(guest, entry.room().code(), 1);

        assertThat(joined.session().roomCode()).isEqualTo(entry.room().code());
        assertThat(joined.room().members()).extracting(m -> m.userId())
                .containsExactlyInAnyOrder(host.getId(), guest.getId());
        assertThat(joined.room().boostPercent()).isEqualTo(10);
        assertThat(view(host, entry.room().code()).boostPercent()).isEqualTo(10);
    }

    @Test
    void join_givesEachMemberTheirOwnSessionWithTheirOwnPlan() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 4, "host task");

        StudySessionDto theirs = join(guest, entry.room().code(), 1, "guest task").session();

        assertThat(theirs.id()).isNotEqualTo(entry.session().id());
        assertThat(theirs.plannedBlocks()).isEqualTo(1);
        RoomDto room = view(guest, entry.room().code());
        assertThat(member(room, host).session().plannedBlocks()).isEqualTo(4);
        assertThat(member(room, host).session().tasks()).extracting(t -> t.text()).containsExactly("host task");
        assertThat(member(room, guest).session().tasks()).extracting(t -> t.text()).containsExactly("guest task");
    }

    @Test
    void join_whileASessionIsAlreadyRunning_isAConflictAndDoesNotAddTheMember() {
        User host = newUser("host");
        User busy = newUser("busy");
        RoomEntryDto entry = create(host, 1);
        as(busy);
        StudySessionDto own = sessions.start(pomodoro(1));

        assertThatThrownBy(() -> rooms.join(entry.room().code(), pomodoro(1)))
                .isInstanceOf(ConflictException.class).hasMessage("You already have a study session running");

        assertThat(sessions.active()).get().extracting(StudySessionDto::id).isEqualTo(own.id());
        assertThat(view(host, entry.room().code()).members()).extracting(m -> m.userId())
                .containsExactly(host.getId());
    }

    @Test
    void join_aRoomYouAreAlreadyStudyingIn_isAConflict() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);

        assertThatThrownBy(() -> join(host, entry.room().code(), 1)).isInstanceOf(ConflictException.class);
        assertThat(sessionRepository.countByRoomIdAndStatusIn(
                roomRepository.findByCode(entry.room().code()).orElseThrow().getId(), List.of(StudySessionStatus.ACTIVE)))
                .isEqualTo(1);
    }

    @Test
    void join_aFullRoom_isAConflictUntilSomeoneLeaves() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        List<User> guests = newUsers("guest", 9);
        guests.forEach(g -> join(g, code, 1));
        User late = newUser("late");

        as(late);
        assertThat(rooms.preview(code).full()).isTrue();
        assertThatThrownBy(() -> rooms.join(code, pomodoro(1)))
                .isInstanceOf(ConflictException.class).hasMessage("This room is full");

        leave(guests.get(0), code);
        assertThat(rooms.preview(code).full()).isFalse();
        as(late);
        assertThat(rooms.join(code, pomodoro(1)).session().roomCode()).isEqualTo(code);
    }

    @Test
    void room_isHiddenFromAnyoneWhoNeverJoined() {
        User host = newUser("host");
        User stranger = newUser("stranger");
        RoomEntryDto entry = create(host, 1);
        as(stranger);
        rooms.preview(entry.room().code());

        assertThatThrownBy(() -> rooms.room(entry.room().code()))
                .isInstanceOf(NotFoundException.class).hasMessage("Study room not found");
        assertThatThrownBy(() -> rooms.leave(entry.room().code())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void room_staysReadableToSomeoneWhoLeft() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        join(guest, entry.room().code(), 1);
        leave(guest, entry.room().code());

        RoomDto room = view(guest, entry.room().code());

        assertThat(member(room, guest).inRoom()).isFalse();
        assertThat(member(room, guest).studying()).isFalse();
        assertThat(member(room, guest).session()).isNull();
        assertThat(member(room, host).inRoom()).isTrue();
    }

    @Test
    void room_keepsTodoTextFromSomeoneWhoLeft() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1, "host secret");
        join(guest, entry.room().code(), 1, "guest secret");

        assertThat(member(view(guest, entry.room().code()), host).session().tasks())
                .extracting(t -> t.text()).containsExactly("host secret");

        leave(guest, entry.room().code());
        RoomDto afterLeaving = view(guest, entry.room().code());

        assertThat(member(afterLeaving, host).session().tasks()).isEmpty();
        assertThat(member(afterLeaving, host).session().tasksTotal()).isEqualTo(1);
        assertThat(member(view(host, entry.room().code()), host).session().tasks())
                .extracting(t -> t.text()).containsExactly("host secret");
    }

    @Test
    void leave_endsTheCallersSessionOnly() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        StudySessionDto theirs = join(guest, entry.room().code(), 1).session();

        StudySessionResult result = leave(guest, entry.room().code());

        assertThat(result.session().id()).isEqualTo(theirs.id());
        assertThat(result.session().status()).isEqualTo(StudySessionStatus.ENDED);
        as(host);
        assertThat(sessions.active()).get().extracting(StudySessionDto::id).isEqualTo(entry.session().id());
        assertThat(view(host, entry.room().code()).boostPercent()).isZero();
    }

    @Test
    void leave_twice_isAConflict() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        leave(host, entry.room().code());

        assertThatThrownBy(() -> leave(host, entry.room().code()))
                .isInstanceOf(ConflictException.class).hasMessage("You've already left this room");
    }

    @Test
    void leave_doesNotEndASessionStartedElsewhere() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        join(guest, entry.room().code(), 1);
        leave(guest, entry.room().code());
        as(guest);
        StudySessionDto solo = sessions.start(pomodoro(1));

        assertThatThrownBy(() -> rooms.leave(entry.room().code())).isInstanceOf(ConflictException.class);

        assertThat(sessions.active()).get().extracting(StudySessionDto::id).isEqualTo(solo.id());
    }

    @Test
    void rejoin_startsANewSessionAndKeepsOneMemberRow() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        StudySessionDto first = join(guest, code, 1).session();
        leave(guest, code);

        RoomEntryDto again = join(guest, code, 2);

        assertThat(again.session().id()).isNotEqualTo(first.id());
        assertThat(again.session().plannedBlocks()).isEqualTo(2);
        RoomDto room = view(guest, code);
        assertThat(room.members()).hasSize(2);
        assertThat(member(room, guest).inRoom()).isTrue();
        assertThat(member(room, guest).studying()).isTrue();
        assertThat(memberRepository.findCurrentUserIds(roomRepository.findByCode(code).orElseThrow().getId()))
                .containsExactlyInAnyOrder(host.getId(), guest.getId());
    }

    @Test
    void minutes_areEachMembersOwnAndAddUpAcrossRejoins() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        StudySessionDto first = join(guest, code, 1).session();
        at(25 * 60);
        checkin(guest, first.id());
        StudySessionDto second = join(guest, code, 1).session();
        at(50 * 60);
        checkin(guest, second.id());

        RoomDto room = view(host, code);

        assertThat(member(room, guest).minutes()).isEqualTo(50);
        assertThat(member(room, host).minutes()).isZero();
    }

    @Test
    void minutes_includeAPartialBlockButNotSomeoneElsesTime() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        join(guest, code, 1);
        at(15 * 60);
        leave(guest, code);
        at(25 * 60);
        checkin(host, entry.session().id());

        RoomDto room = view(guest, code);

        assertThat(member(room, host).minutes()).isEqualTo(25);
        assertThat(member(room, guest).minutes()).isEqualTo(15);
    }

    @Test
    void minutes_leavingBeforeTenMinutesCreditsNothing() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        at(9 * 60);

        leave(host, entry.room().code());

        assertThat(member(view(host, entry.room().code()), host).minutes()).isZero();
    }

    @Test
    void room_closesAfterThirtyIdleMinutesAndStaysReadableToMembers() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 1);
        String code = entry.room().code();
        join(guest, code, 1);
        at(60);
        leave(host, code);
        leave(guest, code);

        at(60 + 29 * 60 + 59);
        assertThat(rooms.closeFinished()).isZero();
        assertThat(view(host, code).closed()).isFalse();

        at(60 + 30 * 60);
        assertThat(view(host, code).closed()).isTrue();
        assertThat(rooms.closeFinished()).isEqualTo(1);
        assertThat(roomRepository.findByCode(code).orElseThrow().getClosedAt()).isEqualTo(clock.instant());
        assertThat(view(guest, code).members()).hasSize(2);
        as(newUser("visitor"));
        assertThat(rooms.preview(code).closed()).isTrue();
    }

    @Test
    void join_aClosedRoom_isAConflict() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        leave(host, entry.room().code());
        at(31 * 60);
        rooms.closeFinished();

        assertThatThrownBy(() -> join(newUser("late"), entry.room().code(), 1))
                .isInstanceOf(ConflictException.class).hasMessage("This room is closed");
        assertThatThrownBy(() -> join(host, entry.room().code(), 1)).isInstanceOf(ConflictException.class);
    }

    @Test
    void join_aRoomThatWentIdleIsClosedEvenBeforeTheSweeperRuns() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 1);
        leave(host, entry.room().code());
        at(31 * 60);

        assertThatThrownBy(() -> join(newUser("late"), entry.room().code(), 1))
                .isInstanceOf(ConflictException.class).hasMessage("This room is closed");
    }

    @Test
    void room_isNotIdleWhileSomeoneStillHasAnOpenSession() {
        User host = newUser("host");
        RoomEntryDto entry = create(host, 8);
        at(3 * 3600);

        assertThat(rooms.closeFinished()).isZero();
        assertThat(view(host, entry.room().code()).closed()).isFalse();
        assertThat(join(newUser("guest"), entry.room().code(), 1).session().roomCode())
                .isEqualTo(entry.room().code());
    }

    @Test
    void room_closesTwentyFourHoursAfterItWasCreatedEvenWithSomeoneStillIn() {
        User host = newUser("host");
        as(host);
        RoomEntryDto entry = rooms.create(new StartSessionRequest(StudySessionMode.TIMER, null, 1440, List.of()));
        roomCodes.add(entry.room().code());
        String code = entry.room().code();

        clock.set(T0.plus(Duration.ofHours(24)).minusSeconds(1));
        assertThat(rooms.closeFinished()).isZero();
        assertThat(view(host, code).closed()).isFalse();

        clock.set(T0.plus(Duration.ofHours(24)));
        assertThat(view(host, code).closed()).isTrue();
        assertThat(rooms.closeFinished()).isEqualTo(1);
        assertThatThrownBy(() -> join(newUser("late"), code, 1))
                .isInstanceOf(ConflictException.class).hasMessage("This room is closed");
        assertThat(view(host, code).members()).extracting(m -> m.userId()).containsExactly(host.getId());
    }

    @Test
    void preview_isRateLimitedPerUser() {
        User host = newUser("host");
        User guesser = newUser("guesser");
        User other = newUser("other");
        String code = create(host, 1).room().code();
        as(guesser);
        for (int i = 0; i < 20; i++) {
            rooms.preview(code);
        }

        assertThatThrownBy(() -> rooms.preview(code)).isInstanceOf(TooManyRequestsException.class);

        as(other);
        assertThat(rooms.preview(code).code()).isEqualTo(code);
    }

    @Test
    void join_isRateLimitedSoCodesCannotBeGuessed() {
        User guesser = newUser("guesser");
        as(guesser);
        StartSessionRequest req = pomodoro(1);
        for (int i = 0; i < 20; i++) {
            assertThatThrownBy(() -> rooms.join("ABCD2345", req)).isInstanceOf(NotFoundException.class);
        }

        assertThatThrownBy(() -> rooms.join("ABCD2345", req)).isInstanceOf(TooManyRequestsException.class);
        assertThatThrownBy(() -> rooms.preview("ABCD2345")).isInstanceOf(TooManyRequestsException.class);
    }
}
