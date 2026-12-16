package com.rnave.studily.studyroom;

import com.rnave.studily.config.ConflictException;
import com.rnave.studily.studyroom.StudyRoomActivity.RoomChangedEvent;
import com.rnave.studily.studyroom.StudyRoomDtos.RoomEntryDto;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

class StudyRoomBroadcastTest extends StudyRoomIntegrationTest {

    private static RoomChangedEvent event(String code) {
        return new RoomChangedEvent("roomChanged", code);
    }

    @Test
    void join_tellsEveryoneCurrentlyInTheRoomAndNobodyWhoLeftEarlier() {
        User host = newUser("host");
        User gone = newUser("gone");
        User newcomer = newUser("newcomer");
        String code = create(host, 1).room().code();
        join(gone, code, 1);
        leave(gone, code);
        clearInvocations(wsSessionRegistry);

        join(newcomer, code, 1);

        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
        verify(wsSessionRegistry, times(1)).sendToUser(newcomer.getId(), event(code));
        verify(wsSessionRegistry, never()).sendToUser(eq(gone.getId()), any());
    }

    @Test
    void create_tellsTheCreator() {
        User host = newUser("host");

        String code = create(host, 1).room().code();

        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
    }

    @Test
    void checkin_tellsTheOtherMembers() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2);
        String code = entry.room().code();
        join(guest, code, 2);
        at(25 * 60);
        clearInvocations(wsSessionRegistry);

        checkin(host, entry.session().id());

        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
        verify(wsSessionRegistry, times(1)).sendToUser(guest.getId(), event(code));
    }

    @Test
    void pauseResumeAndTaskChanges_tellTheOtherMembers() {
        User host = newUser("host");
        User guest = newUser("guest");
        RoomEntryDto entry = create(host, 2, "read");
        String code = entry.room().code();
        join(guest, code, 2);
        as(host);

        clearInvocations(wsSessionRegistry);
        sessions.pause(entry.session().id());
        verify(wsSessionRegistry, times(1)).sendToUser(guest.getId(), event(code));

        clearInvocations(wsSessionRegistry);
        sessions.resume(entry.session().id());
        verify(wsSessionRegistry, times(1)).sendToUser(guest.getId(), event(code));

        clearInvocations(wsSessionRegistry);
        at(6 * 60);
        sessions.updateTask(entry.session().id(), entry.session().tasks().get(0).id(), true, null);
        verify(wsSessionRegistry, times(1)).sendToUser(guest.getId(), event(code));

        clearInvocations(wsSessionRegistry);
        sessions.addTask(entry.session().id(), "write");
        verify(wsSessionRegistry, times(1)).sendToUser(guest.getId(), event(code));
    }

    @Test
    void leave_tellsTheMembersWhoStayButNotThoseWhoLeftBefore() {
        User host = newUser("host");
        User gone = newUser("gone");
        User leaver = newUser("leaver");
        String code = create(host, 1).room().code();
        join(gone, code, 1);
        join(leaver, code, 1);
        leave(gone, code);
        clearInvocations(wsSessionRegistry);

        leave(leaver, code);

        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
        verify(wsSessionRegistry, never()).sendToUser(eq(gone.getId()), any());
    }

    @Test
    void sweeperEndingASession_tellsTheMembersWhoStay() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        join(slow, code, 1);
        at(25 * 60);
        checkin(host, entry.session().id());
        at(35 * 60 + 1);
        clearInvocations(wsSessionRegistry);

        sweep();

        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
    }

    @Test
    void aSoloSession_sendsNoRoomEvents() {
        User solo = newUser("solo");
        as(solo);

        StudySessionDto session = sessions.start(pomodoro(1));
        at(25 * 60);
        sessions.checkin(session.id());

        verify(wsSessionRegistry, never()).sendToUser(any(), any());
    }

    @Test
    void resumingAnExpiredPause_tellsTheRoomOnlyOnceTheExpiryIsSaved() {
        User host = newUser("host");
        User slow = newUser("slow");
        RoomEntryDto entry = create(host, 3);
        String code = entry.room().code();
        StudySessionDto theirs = join(slow, code, 2).session();
        at(35 * 60 + 1);
        sweep();
        at(66 * 60);
        clearInvocations(wsSessionRegistry);
        as(slow);

        assertThatThrownBy(() -> sessions.resume(theirs.id()))
                .isInstanceOf(ConflictException.class).hasMessage("This session expired");

        assertThat(sessionRepository.findById(theirs.id()).orElseThrow().getStatus())
                .isEqualTo(StudySessionStatus.EXPIRED);
        verify(wsSessionRegistry, times(1)).sendToUser(host.getId(), event(code));
        assertThat(memberRepository.findCurrentUserIds(roomRepository.findByCode(code).orElseThrow().getId()))
                .containsExactly(host.getId());
    }
}
