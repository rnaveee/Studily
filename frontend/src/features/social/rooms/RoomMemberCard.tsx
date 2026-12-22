import { Check, Circle } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import { useNow } from "../../../lib/clock";
import { BlockRow } from "../../learn/sessions/SessionParts";
import { formatMinutes, MODE_LABEL } from "../../learn/sessions/sessionFormat";
import { sessionClock, type Phase } from "../../learn/sessions/sessionClock";
import type { RoomMember, RoomMemberSession } from "./types";

const STATUS: Record<Phase, string> = {
  focus: "Focusing",
  break: "On a break",
  checkin: "Almost done",
  late: "Checking in",
  expired: "Away",
  paused: "Away",
  held: "Paused",
};

export default function RoomMemberCard({
  member,
  session,
  receivedAt,
}: {
  member: RoomMember;
  session: RoomMemberSession;
  receivedAt: number;
}) {
  const skew = Date.parse(session.serverNow) - receivedAt;
  const now = useNow(1000) + skew;
  const { phase, color, startMs, dueMs, ring } = sessionClock(session, now, skew);
  const away = phase === "paused" || phase === "expired";
  const name = member.name || member.username;

  return (
    <li
      className="min-w-0 rounded-xl border p-4"
      style={{
        borderColor: `color-mix(in srgb, ${color} 30%, var(--line))`,
        background: `color-mix(in srgb, ${color} 4%, var(--surface))`,
      }}
    >
      <div className="flex items-center gap-3">
        <Avatar name={member.name} username={member.username} avatarUrl={member.avatarUrl} flair={member.flair} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-fg">{name}</p>
          <p className="truncate text-[12px] font-medium" style={{ color: away ? "var(--fg-3)" : color }}>
            {STATUS[phase]}
          </p>
        </div>
        {!away && (
          <span className="shrink-0 font-mono text-[20px] font-bold leading-none tabular-nums text-fg">{ring.clock}</span>
        )}
      </div>

      <p className="mb-1.5 mt-3 text-[11px] text-fg-3">
        {MODE_LABEL[session.mode]} · Block {Math.min(session.currentBlock, session.plannedBlocks)} of{" "}
        {session.plannedBlocks}
      </p>
      <BlockRow session={session} phase={phase} now={now} startMs={startMs} dueMs={dueMs} />

      {session.tasks.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-1.5 flex justify-between text-[12px]">
            <span className="font-semibold text-fg">Tasks</span>
            <span className="tabular-nums text-fg-3">
              {session.tasksDone}/{session.tasksTotal} done
            </span>
          </p>
          <ul className="max-h-40 space-y-1.5 overflow-y-auto">
            {session.tasks.map((t, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] leading-snug">
                {t.done ? (
                  <Check size={13} strokeWidth={3} className="mt-0.5 shrink-0 text-green" aria-label="Done" />
                ) : (
                  <Circle size={13} className="mt-0.5 shrink-0 text-fg-3" aria-label="Not done" />
                )}
                <span className={`min-w-0 break-words ${t.done ? "text-fg-3 line-through" : "text-fg-2"}`}>{t.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function PastMemberRow({ member }: { member: RoomMember }) {
  return (
    <li className="flex min-w-0 items-center gap-3 py-1.5">
      <Avatar name={member.name} username={member.username} avatarUrl={member.avatarUrl} flair={member.flair} size={32} />
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">{member.name || member.username}</span>
      <span className="shrink-0 text-[12.5px] tabular-nums text-fg-3">{formatMinutes(member.minutes)}</span>
    </li>
  );
}
