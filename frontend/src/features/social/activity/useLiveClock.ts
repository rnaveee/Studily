import { useNow } from "../../../lib/clock";
import { formatMs, pomodoroColor } from "../../../lib/pomodoro";
import type { Phase } from "../../learn/sessions/useSessionControls";
import type { LiveSession } from "./types";

const IDLE = "var(--fg-3)";

export function useLiveClock(session: LiveSession, receivedAt: number) {
  const now = useNow(1000) + Date.parse(session.serverNow) - receivedAt;
  const block = session.blocks.find((b) => b.index === session.currentBlock && b.status === "RUNNING");
  const startMs = block ? Date.parse(block.startedAt) : 0;
  const dueMs = block ? Date.parse(block.dueAt) : 0;
  const pausedMs = block && session.userPausedAt ? Date.parse(session.userPausedAt) : null;
  const at = pausedMs ?? now;
  const onBreak = at < startMs;
  const leftMs = (onBreak ? startMs : dueMs) - at;
  const spanMs = onBreak ? session.breakMinutes * 60_000 : dueMs - startMs;

  let phase: Phase;
  if (!block) phase = "paused";
  else if (pausedMs !== null) phase = "held";
  else if (onBreak) phase = "break";
  else if (now <= dueMs) phase = "focus";
  else phase = "late";

  const ring = {
    color: IDLE,
    fraction: Math.min(1, Math.max(0, leftMs / Math.max(1, spanMs))),
    label: "On hold",
    clock: formatMs(leftMs),
    caption: "",
  };
  if (phase === "focus") {
    ring.color = pomodoroColor("study");
    ring.label = "Focus";
    ring.caption = "left in this block";
  } else if (phase === "break") {
    ring.color = pomodoroColor("break");
    ring.label = "Break";
    ring.caption = `until block ${session.currentBlock}`;
  } else if (phase === "late") {
    ring.color = "var(--blue-vivid)";
    ring.label = "Block done";
    ring.caption = "Waiting to check in";
  } else if (phase === "held") {
    ring.label = "Paused";
    ring.caption = onBreak ? "During a break" : "left in this block";
  }

  const barPhase: Phase = phase === "held" && !onBreak ? "focus" : phase;

  return { barPhase, now: at, startMs, dueMs, ring };
}
