import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ListChecks } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import Modal from "../../../components/Modal";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import { BlockRow, Ring } from "../../learn/sessions/SessionParts";
import { MODE_LABEL } from "../../learn/sessions/sessionFormat";
import { activityKeys, sessionEnded, useLiveSession } from "./useActivity";
import { useLiveClock } from "./useLiveClock";
import type { FriendActivity, LiveSession } from "./types";
import type { StudySessionDto } from "../../../types";

export default function LiveSessionModal({ friend, onClose }: { friend: FriendActivity; onClose: () => void }) {
  const qc = useQueryClient();
  const { data, error, dataUpdatedAt, refetch } = useLiveSession(friend.userId);
  const ended = sessionEnded(error);
  const name = friend.name || friend.username;

  useEffect(() => {
    if (ended) qc.invalidateQueries({ queryKey: activityKeys.friends });
  }, [ended, qc]);

  return (
    <Modal title="Study session" onClose={onClose} dismissOnBackdrop>
      <Link
        to={`/users/${friend.userId}`}
        className="press -mx-2 flex min-h-[44px] items-center gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-surface-hi"
      >
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center">
          <Avatar
            name={friend.name}
            username={friend.username}
            avatarUrl={friend.avatarUrl}
            flair={friend.flair}
            size={friend.flair ? 38 : 44}
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium text-fg">{name}</span>
          <span className="block truncate text-[12px] text-fg-3">@{friend.username}</span>
        </span>
      </Link>

      {ended ? (
        <p role="status" className="py-8 text-center text-[13px] text-fg-2">
          This session is paused or has ended.
        </p>
      ) : data ? (
        <LiveSessionView session={data} receivedAt={dataUpdatedAt} />
      ) : error ? (
        <QueryError onRetry={() => refetch()} message="Couldn't load this session. Try again." />
      ) : (
        <div className="flex justify-center py-10">
          <Spinner label="Loading session" />
        </div>
      )}
    </Modal>
  );
}

function LiveSessionView({ session, receivedAt }: { session: LiveSession; receivedAt: number }) {
  const { barPhase, now, startMs, dueMs, ring } = useLiveClock(session, receivedAt);
  return (
    <div className="space-y-4">
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: ring.color }}>
        {MODE_LABEL[session.mode]} · Block {Math.min(session.currentBlock, session.plannedBlocks)} of{" "}
        {session.plannedBlocks}
      </p>
      <Ring {...ring} />
      <BlockRow session={asBlockRowSession(session)} phase={barPhase} now={now} startMs={startMs} dueMs={dueMs} />
      {session.tasksTotal > 0 && (
        <p className="flex items-center gap-2 border-t border-line pt-3 text-[13px] text-fg-2">
          <ListChecks size={15} className="text-fg-3" />
          {session.tasksDone} of {session.tasksTotal} {session.tasksTotal === 1 ? "task" : "tasks"} done
        </p>
      )}
    </div>
  );
}

function asBlockRowSession(session: LiveSession): StudySessionDto {
  return {
    id: 0,
    mode: session.mode,
    status: session.status,
    plannedBlocks: session.plannedBlocks,
    blockMinutes: session.blockMinutes,
    breakMinutes: session.breakMinutes,
    plannedMinutes: session.plannedBlocks * session.blockMinutes,
    startedAt: session.startedAt,
    endedAt: null,
    currentBlock: session.currentBlock,
    checkinOpensAt: null,
    checkinClosesAt: null,
    creditedMinutes: session.creditedMinutes,
    xpAwarded: 0,
    multiplier: 1,
    tasks: [],
    blocks: session.blocks.map((b) => ({ ...b, creditedMinutes: 0, xpAwarded: 0 })),
    userPausedAt: session.userPausedAt,
    serverNow: session.serverNow,
  };
}
