package com.rnave.studily.activity;

import com.rnave.studily.studysession.StudyBlockStatus;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionBlock;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.FlairRef;

import java.time.Instant;
import java.util.List;

public class ActivityDtos {

    public record FriendActivityDto(
            Long userId,
            String username,
            String name,
            String avatarUrl,
            FlairRef flair,
            ActivityStatus status,
            boolean sessionViewable) {
    }

    public record PastSessionDto(Long id, StudySessionMode mode, Instant startedAt, int creditedMinutes) {

        public static PastSessionDto from(StudySession s) {
            return new PastSessionDto(s.getId(), s.getMode(), s.getStartedAt(), s.getCreditedMinutes());
        }
    }

    public record LiveBlockDto(int index, StudyBlockStatus status, Instant startedAt, Instant dueAt) {

        public static LiveBlockDto from(StudySessionBlock b) {
            return new LiveBlockDto(b.getBlockIndex(), b.getStatus(), b.getStartedAt(), b.getDueAt());
        }
    }

    public record LiveSessionDto(
            Long userId,
            String username,
            String name,
            String avatarUrl,
            FlairRef flair,
            StudySessionMode mode,
            StudySessionStatus status,
            int plannedBlocks,
            int blockMinutes,
            int breakMinutes,
            int currentBlock,
            Instant startedAt,
            List<LiveBlockDto> blocks,
            int creditedMinutes,
            long tasksDone,
            long tasksTotal,
            Instant userPausedAt,
            Instant serverNow) {
    }
}
