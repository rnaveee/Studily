package com.rnave.studily.studyroom;

import com.rnave.studily.conversation.ws.WsSessionRegistry;
import com.rnave.studily.studyroom.StudyRoomActivity.RoomChangedEvent;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class StudyRoomActivityTest {

    private static final Instant NOW = Instant.parse("2026-12-15T17:00:00Z");

    private StudyRoomRepository roomRepository;
    private StudyRoomMemberRepository memberRepository;
    private WsSessionRegistry registry;
    private StudyRoomActivity activity;
    private StudyRoom room;

    @BeforeEach
    void setUp() {
        roomRepository = mock(StudyRoomRepository.class);
        memberRepository = mock(StudyRoomMemberRepository.class);
        registry = mock(WsSessionRegistry.class);
        activity = new StudyRoomActivity(roomRepository, memberRepository, registry);
        room = new StudyRoom();
        room.setId(5L);
        room.setCode("ABCD2345");
        TransactionSynchronizationManager.initSynchronization();
    }

    @AfterEach
    void tearDown() {
        TransactionSynchronizationManager.clearSynchronization();
    }

    private StudySession sessionOf(long userId, StudySessionStatus status, StudyRoom inRoom) {
        User user = new User();
        user.setId(userId);
        StudySession session = new StudySession();
        session.setUser(user);
        session.setRoom(inRoom);
        session.setStatus(status);
        return session;
    }

    private void commit() {
        for (TransactionSynchronization sync : List.copyOf(TransactionSynchronizationManager.getSynchronizations())) {
            sync.afterCommit();
        }
    }

    @Test
    void entered_recordsTheMemberAndTellsEveryCurrentMemberOnlyAfterCommit() {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(1L, 2L));

        activity.entered(room, 2L, NOW);

        verify(memberRepository).enter(5L, 2L, NOW);
        verify(roomRepository).touch(5L, NOW);
        verify(registry, never()).sendToUser(anyLong(), any());

        commit();

        RoomChangedEvent event = new RoomChangedEvent("roomChanged", "ABCD2345");
        verify(registry, times(1)).sendToUser(1L, event);
        verify(registry, times(1)).sendToUser(2L, event);
        verify(registry, times(2)).sendToUser(anyLong(), any());
    }

    @Test
    void changed_sendsNothingWhenTheTransactionRollsBack() {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(1L, 2L));

        activity.changed(sessionOf(1L, StudySessionStatus.ACTIVE, room), NOW);
        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
        }

        verify(registry, never()).sendToUser(anyLong(), any());
    }

    @Test
    void changed_tellsOnlyTheCurrentMembersAndNotSomeoneWhoLeftEarlier() {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(1L, 2L));

        activity.changed(sessionOf(1L, StudySessionStatus.ACTIVE, room), NOW);
        commit();

        verify(registry).sendToUser(1L, new RoomChangedEvent("roomChanged", "ABCD2345"));
        verify(registry).sendToUser(2L, new RoomChangedEvent("roomChanged", "ABCD2345"));
        verify(registry, never()).sendToUser(3L, new RoomChangedEvent("roomChanged", "ABCD2345"));
        verify(memberRepository, never()).leave(anyLong(), anyLong(), any());
    }

    @ParameterizedTest
    @EnumSource(value = StudySessionStatus.class, names = {"COMPLETED", "ENDED", "EXPIRED"})
    void changed_aFinishedSessionTakesTheMemberOutOfTheRoom(StudySessionStatus status) {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(2L));

        activity.changed(sessionOf(1L, status, room), NOW);

        verify(memberRepository).leave(5L, 1L, NOW);
        verify(roomRepository).touch(5L, NOW);
        commit();
        verify(registry).sendToUser(2L, new RoomChangedEvent("roomChanged", "ABCD2345"));
    }

    @ParameterizedTest
    @EnumSource(value = StudySessionStatus.class, names = {"ACTIVE", "PAUSED"})
    void changed_anOpenSessionKeepsTheMemberInTheRoom(StudySessionStatus status) {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(1L, 2L));

        activity.changed(sessionOf(1L, status, room), NOW);

        verify(memberRepository, never()).leave(anyLong(), anyLong(), any());
        verify(roomRepository, never()).touch(anyLong(), any());
    }

    @Test
    void changed_aSoloSessionDoesNothing() {
        activity.changed(sessionOf(1L, StudySessionStatus.ENDED, null), NOW);
        commit();

        verifyNoInteractions(memberRepository, roomRepository, registry);
    }

    @Test
    void changed_alwaysTellsTheMemberWhoseSessionChanged() {
        when(memberRepository.findCurrentUserIds(5L)).thenReturn(List.of(2L));

        activity.changed(sessionOf(1L, StudySessionStatus.ENDED, room), NOW);
        commit();

        assertThat(TransactionSynchronizationManager.getSynchronizations()).hasSize(1);
        verify(registry).sendToUser(1L, new RoomChangedEvent("roomChanged", "ABCD2345"));
        verify(registry).sendToUser(2L, new RoomChangedEvent("roomChanged", "ABCD2345"));
    }
}
