package com.rnave.studily.studyroom;

import com.rnave.studily.studysession.StudyBlockStatus;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlock;
import com.rnave.studily.studysession.StudySessionDtos.StudySessionDto;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.studysession.StudySessionTask;
import com.rnave.studily.user.FlairRef;

import java.time.Instant;
import java.util.List;

public class StudyRoomDtos {

    public record RoomPreviewMemberDto(String name, String username, String avatarUrl, FlairRef flair) {
    }

    public record RoomPreviewDto(
            String code,
            String hostName,
            StudySessionMode mode,
            int plannedBlocks,
            int studying,
            List<RoomPreviewMemberDto> members,
            boolean full,
            boolean closed,
            boolean member) {
    }

    public record RoomBlockDto(int index, StudyBlockStatus status, Instant startedAt, Instant dueAt) {

        static RoomBlockDto from(StudySessionBlock b) {
            return new RoomBlockDto(b.getBlockIndex(), b.getStatus(), b.getStartedAt(), b.getDueAt());
        }
    }

    public record RoomTaskDto(String text, boolean done) {

        static RoomTaskDto from(StudySessionTask t) {
            return new RoomTaskDto(t.getText(), t.getDoneAt() != null);
        }
    }

    public record RoomMemberSessionDto(
            StudySessionMode mode,
            StudySessionStatus status,
            int plannedBlocks,
            int blockMinutes,
            int breakMinutes,
            int currentBlock,
            Instant startedAt,
            List<RoomBlockDto> blocks,
            int creditedMinutes,
            int tasksDone,
            int tasksTotal,
            List<RoomTaskDto> tasks,
            Instant userPausedAt,
            Instant serverNow) {

        static RoomMemberSessionDto from(StudySession s, List<StudySessionBlock> blocks,
                                         List<StudySessionTask> tasks, Instant now) {
            return new RoomMemberSessionDto(s.getMode(), s.getStatus(), s.getPlannedBlocks(), s.getBlockMinutes(),
                    s.getBreakMinutes(), s.getCurrentBlock(), s.getStartedAt(),
                    blocks.stream().map(RoomBlockDto::from).toList(), s.getCreditedMinutes(),
                    (int) tasks.stream().filter(t -> t.getDoneAt() != null).count(), tasks.size(),
                    tasks.stream().map(RoomTaskDto::from).toList(), s.getUserPausedAt(), now);
        }

        RoomMemberSessionDto withoutTaskText() {
            return new RoomMemberSessionDto(mode, status, plannedBlocks, blockMinutes, breakMinutes, currentBlock,
                    startedAt, blocks, creditedMinutes, tasksDone, tasksTotal, List.of(), userPausedAt, serverNow);
        }
    }

    public record RoomMemberDto(
            Long userId,
            String username,
            String name,
            String avatarUrl,
            FlairRef flair,
            boolean studying,
            boolean inRoom,
            int minutes,
            RoomMemberSessionDto session) {
    }

    public record RoomDto(
            String code,
            Instant createdAt,
            boolean closed,
            int boostPercent,
            Instant serverNow,
            List<RoomMemberDto> members) {
    }

    public record RoomEntryDto(RoomDto room, StudySessionDto session) {
    }
}
