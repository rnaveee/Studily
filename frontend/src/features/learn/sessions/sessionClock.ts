import { formatTime } from "../../../lib/format";
import { formatMs, pomodoroColor } from "../../../lib/pomodoro";
import type { StudySessionDto } from "../../../types";

export type Phase = "focus" | "break" | "checkin" | "late" | "expired" | "paused" | "held";

export type ClockSession = Pick<StudySessionDto, "status" | "breakMinutes" | "currentBlock" | "userPausedAt"> & {
  blocks: Pick<StudySessionDto["blocks"][number], "index" | "status" | "startedAt" | "dueAt">[];
  checkinOpensAt?: string | null;
  checkinClosesAt?: string | null;
};

const FOCUS = pomodoroColor("study");
const BREAK = pomodoroColor("break");
const CHECKIN = "var(--blue-vivid)";
const USER_PAUSE_LIMIT_MS = 30 * 60_000;

export function sessionClock(session: ClockSession, now: number, skew: number) {
  const current = session.blocks.find((b) => b.index === session.currentBlock) ?? null;
  const running = session.status === "ACTIVE" && current?.status === "RUNNING" ? current : null;
  const startMs = running ? Date.parse(running.startedAt) : 0;
  const dueMs = running ? Date.parse(running.dueAt) : 0;
  const opensMs = session.checkinOpensAt ? Date.parse(session.checkinOpensAt) : dueMs - 2 * 60_000;
  const closesMs = session.checkinClosesAt ? Date.parse(session.checkinClosesAt) : dueMs + 10 * 60_000;
  const heldMs = running && session.userPausedAt ? Date.parse(session.userPausedAt) : null;

  let phase: Phase;
  if (!running) phase = "paused";
  else if (heldMs !== null) phase = "held";
  else if (now < startMs) phase = "break";
  else if (now < opensMs) phase = "focus";
  else if (now <= dueMs) phase = "checkin";
  else if (now <= closesMs) phase = "late";
  else phase = "expired";

  const color =
    phase === "break"
      ? BREAK
      : phase === "late" || phase === "checkin"
        ? CHECKIN
        : phase === "paused" || phase === "expired" || phase === "held"
          ? "var(--fg-3)"
          : FOCUS;
  const localTime = (ms: number) => formatTime(new Date(ms - skew).toISOString());

  let fraction = 1;
  let clock = "--:--";
  let label = "Focus";
  let caption = "";
  if (phase === "focus" || phase === "checkin") {
    fraction = (dueMs - now) / Math.max(1, dueMs - startMs);
    clock = formatMs(dueMs - now);
    label = phase === "checkin" ? "Almost done" : "Focus";
    caption = `Ends at ${localTime(dueMs)}`;
  } else if (phase === "break") {
    fraction = (startMs - now) / Math.max(1, session.breakMinutes * 60_000);
    clock = formatMs(startMs - now);
    label = "Break";
    caption = `Block ${session.currentBlock} at ${localTime(startMs)}`;
  } else if (phase === "late") {
    fraction = (closesMs - now) / Math.max(1, closesMs - dueMs);
    clock = formatMs(closesMs - now);
    label = "Check in!";
    caption = "left to check in";
  } else if (phase === "expired") {
    fraction = 0;
    clock = "00:00";
    label = "Missed";
    caption = "Updating…";
  } else if (phase === "held" && heldMs !== null) {
    const inBreak = heldMs < startMs;
    const left = inBreak ? startMs - heldMs : dueMs - heldMs;
    fraction = left / Math.max(1, inBreak ? session.breakMinutes * 60_000 : dueMs - startMs);
    clock = formatMs(left);
    label = "Paused";
    caption = `Ends in ${formatMs(heldMs + USER_PAUSE_LIMIT_MS - now)}`;
  } else {
    label = "On hold";
    caption = "Missed a check-in";
  }

  return {
    phase,
    color,
    startMs,
    dueMs,
    opensMs,
    ring: {
      color,
      fraction: Math.min(1, Math.max(0, fraction)),
      label,
      clock,
      caption,
      glow: phase === "focus" || phase === "break",
    },
  };
}
