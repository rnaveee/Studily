package com.rnave.studily.studyroom;

import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomMemberDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class StudyRoomIndependenceTest extends StudyRoomIntegrationTest {

    private static final int BLOCK = 25 * 60;

    private RoomMemberDto snapshot(User viewer, String code) {
        return member(view(viewer, code), viewer);
    }

    private StudySessionStatus statusOf(StudySessionDto session) {
        return sessionRepository.findById(session.id()).orElseThrow().getStatus();
    }

    @Test
    void missedCheckin_pausesOnlyThatMembersSession() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        StudySessionDto theirs = join(slow, code, 2).session();
        at(BLOCK);
        checkin(host, entry.session().id());
        at(35 * 60 + 1);
        RoomMemberDto before = snapshot(host, code);

        sweep();

        assertThat(statusOf(theirs)).isEqualTo(StudySessionStatus.PAUSED);
        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
        assertThat(statusOf(entry.session())).isEqualTo(StudySessionStatus.ACTIVE);
        RoomMemberDto paused = member(view(host, code), slow);
        assertThat(paused.studying()).isFalse();
        assertThat(paused.inRoom()).isTrue();
        assertThat(view(host, code).boostPercent()).isZero();
    }

    @Test
    void missedCheckin_leavesTheOthersAbleToCheckInAndEarnTheirXp() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        join(slow, code, 2);
        at(BLOCK);
        checkin(host, entry.session().id());
        at(35 * 60 + 1);
        sweep();
        at(55 * 60);

        int xp = checkin(host, entry.session().id()).delta().xpGained();

        assertThat(xp).isEqualTo(60);
        assertThat(groupBonus(entry.session().id(), 2)).isEqualByComparingTo("0.00");
    }

    @Test
    void missedCheckinOnTheLastBlock_expiresThatMemberAndTheRoomShowsIt() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        StudySessionDto theirs = join(slow, code, 1).session();
        at(BLOCK);
        checkin(host, entry.session().id());
        at(35 * 60 + 1);
        RoomMemberDto before = snapshot(host, code);

        sweep();

        assertThat(statusOf(theirs)).isEqualTo(StudySessionStatus.EXPIRED);
        RoomMemberDto gone = member(view(host, code), slow);
        assertThat(gone.inRoom()).isFalse();
        assertThat(gone.studying()).isFalse();
        assertThat(gone.session()).isNull();
        assertThat(memberRepository.findCurrentUserIds(roomRepository.findByCode(code).orElseThrow().getId()))
                .containsExactly(host.getId());
        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
    }

    @Test
    void expiredPause_removesTheMemberFromTheRoomWithoutTouchingTheOthers() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        StudySessionDto theirs = join(slow, code, 2).session();
        at(BLOCK);
        checkin(host, entry.session().id());
        at(35 * 60 + 1);
        sweep();
        at(55 * 60);
        checkin(host, entry.session().id());
        at(65 * 60 + 2);
        RoomMemberDto before = snapshot(host, code);

        sweep();

        assertThat(statusOf(theirs)).isEqualTo(StudySessionStatus.EXPIRED);
        assertThat(member(view(host, code), slow).inRoom()).isFalse();
        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
        assertThat(statusOf(entry.session())).isEqualTo(StudySessionStatus.ACTIVE);
    }

    @Test
    void staleUserPause_endsThatMembersSessionAndLeavesTheRoom() {
        User host = newUser("host");
        User napper = newUser("napper");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        StudySessionDto theirs = join(napper, code, 2).session();
        at(10 * 60);
        as(napper);
        sessions.pause(theirs.id());
        at(BLOCK);
        checkin(host, entry.session().id());
        at(40 * 60 + 1);
        RoomMemberDto before = snapshot(host, code);

        sweep();

        assertThat(statusOf(theirs)).isEqualTo(StudySessionStatus.ENDED);
        assertThat(member(view(host, code), napper).inRoom()).isFalse();
        assertThat(memberRepository.findCurrentUserIds(roomRepository.findByCode(code).orElseThrow().getId()))
                .containsExactly(host.getId());
        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
    }

    @Test
    void leaving_changesNothingInTheOthersSession() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2, "read");
        String code = entry.room().code();
        join(guest, code, 2);
        at(10 * 60);
        RoomMemberDto before = snapshot(host, code);

        leave(guest, code);

        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
        assertThat(statusOf(entry.session())).isEqualTo(StudySessionStatus.ACTIVE);
    }

    @Test
    void pausingYourOwnTimer_doesNotPauseAnyoneElses() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2);
        String code = entry.room().code();
        StudySessionDto theirs = join(guest, code, 2).session();
        at(5 * 60);
        RoomMemberDto before = snapshot(host, code);

        as(guest);
        sessions.pause(theirs.id());

        assertThat(snapshot(host, code)).usingRecursiveComparison().isEqualTo(before);
        assertThat(member(view(host, code), guest).studying()).isFalse();
        assertThat(member(view(host, code), guest).inRoom()).isTrue();
    }

    @Test
    void ownTasksAndTimers_stayWithTheirOwner() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2, "host task");
        String code = entry.room().code();
        StudySessionDto theirs = join(guest, code, 2, "guest task").session();
        at(6 * 60);
        as(guest);
        sessions.updateTask(theirs.id(), theirs.tasks().get(0).id(), true, null);

        RoomMemberDto hostView = member(view(guest, code), host);
        RoomMemberDto guestView = member(view(host, code), guest);

        assertThat(hostView.session().tasksDone()).isZero();
        assertThat(guestView.session().tasksDone()).isEqualTo(1);
        assertThat(guestView.session().tasks()).extracting(t -> t.text(), t -> t.done())
                .containsExactly(org.assertj.core.groups.Tuple.tuple("guest task", true));
    }
}
