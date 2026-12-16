package com.rnave.studily.studyroom;

import com.rnave.studily.conversation.ws.WsSessionRegistry;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;

@Component
public class StudyRoomActivity {

    private final StudyRoomRepository roomRepository;
    private final StudyRoomMemberRepository memberRepository;
    private final WsSessionRegistry wsSessionRegistry;

    public StudyRoomActivity(StudyRoomRepository roomRepository, StudyRoomMemberRepository memberRepository,
                             WsSessionRegistry wsSessionRegistry) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.wsSessionRegistry = wsSessionRegistry;
    }

    public record RoomChangedEvent(String type, String code) {
        static RoomChangedEvent of(String code) {
            return new RoomChangedEvent("roomChanged", code);
        }
    }

    @Transactional
    public void entered(StudyRoom room, Long userId, Instant now) {
        memberRepository.enter(room.getId(), userId, now);
        roomRepository.touch(room.getId(), now);
        broadcast(room, userId);
    }

    @Transactional
    public void changed(StudySession session, Instant now) {
        StudyRoom room = session.getRoom();
        if (room == null) {
            return;
        }
        Long userId = session.getUser().getId();
        if (session.getStatus() != StudySessionStatus.ACTIVE && session.getStatus() != StudySessionStatus.PAUSED) {
            memberRepository.leave(room.getId(), userId, now);
            roomRepository.touch(room.getId(), now);
        }
        broadcast(room, userId);
    }

    private void broadcast(StudyRoom room, Long actorId) {
        Set<Long> userIds = new LinkedHashSet<>(memberRepository.findCurrentUserIds(room.getId()));
        userIds.add(actorId);
        RoomChangedEvent event = RoomChangedEvent.of(room.getCode());
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                userIds.forEach(id -> wsSessionRegistry.sendToUser(id, event));
            }
        });
    }
}
