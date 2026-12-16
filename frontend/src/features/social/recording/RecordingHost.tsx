import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CameraOff, Film, Pause, Square, X } from "lucide-react";
import { getToken } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { useConfirm } from "../../../lib/confirm";
import { useActiveSession } from "../../progress/useProgress";
import AfterSession from "../AfterSession";
import {
  discardRecording,
  dismissInterrupted,
  haltCamera,
  resumeCamera,
  stopRecording,
  syncAccount,
  syncSession,
  useRecorder,
} from "./recorder";

export default function RecordingHost() {
  const { user, loading } = useAuth();
  const active = useActiveSession();
  const { phase, resuming, leftover } = useRecorder();
  const confirm = useConfirm();
  const [readyFor, setReadyFor] = useState<number | null>(null);
  const [finishing, setFinishing] = useState<number | null>(null);
  const userId = user?.id ?? null;
  const session = active.data;

  useEffect(() => {
    if (userId === null && (loading || getToken())) return;
    let current = true;
    setReadyFor(null);
    setFinishing(null);
    void syncAccount(userId).then(() => {
      if (current) setReadyFor(userId);
    });
    return () => {
      current = false;
    };
  }, [userId, loading]);

  useEffect(() => {
    if (userId === null || readyFor !== userId || session === undefined) return;
    syncSession(session);
  }, [userId, readyFor, session]);

  useEffect(() => {
    const onStorage = () => {
      if (!getToken()) void syncAccount(null);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      haltCamera();
    };
  }, []);

  async function discardLeftover(sessionId: number) {
    const ok = await confirm({
      title: "Delete this recording?",
      message: "It only exists on this device, so it can't be brought back.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (ok) await discardRecording(sessionId);
  }

  if (finishing !== null) {
    return <AfterSession sessionId={finishing} roomCode={null} onDone={() => setFinishing(null)} />;
  }

  if (phase === "interrupted") {
    return (
      <Pill>
        <CameraOff size={15} className="shrink-0 text-fg-3" aria-hidden />
        <span className="whitespace-nowrap">Camera is off</span>
        <PillButton onClick={() => void resumeCamera()} disabled={resuming}>
          {resuming ? "Starting…" : "Resume"}
        </PillButton>
        <PillIcon label="Stop recording this session" onClick={dismissInterrupted} />
      </Pill>
    );
  }

  if (phase !== "idle") {
    return (
      <Pill>
        {phase === "recording" && (
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full motion-reduce:animate-none"
            style={{ background: "var(--red-vivid)" }}
          />
        )}
        {phase === "paused" && <Pause size={14} className="shrink-0 text-fg-3" aria-hidden />}
        {phase === "waiting" && <CameraOff size={15} className="shrink-0 text-fg-3" aria-hidden />}
        <span className="whitespace-nowrap">
          {phase === "recording" ? "Recording" : phase === "paused" ? "Recording paused" : "Waiting for camera"}
        </span>
        <PillButton onClick={stopRecording} label="Stop recording">
          <Square size={11} fill="currentColor" strokeWidth={0} aria-hidden />
          Stop
        </PillButton>
      </Pill>
    );
  }

  if (leftover) {
    return (
      <Pill behindModals>
        <Film size={15} className="shrink-0 text-accent" aria-hidden />
        <span className="whitespace-nowrap">Unfinished recording</span>
        <PillButton onClick={() => setFinishing(leftover.sessionId)}>Open</PillButton>
        <PillIcon label="Delete unfinished recording" onClick={() => void discardLeftover(leftover.sessionId)} />
      </Pill>
    );
  }

  return null;
}

function Pill({ children, behindModals = false }: { children: ReactNode; behindModals?: boolean }) {
  return createPortal(
    <div
      className={`pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+112px)] flex justify-center px-3 md:top-3 ${
        behindModals ? "z-[60]" : "z-[120]"
      }`}
    >
      <div
        role="status"
        className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface pl-4 pr-1 text-[13px] font-semibold text-fg animate-in"
        style={{ boxShadow: "var(--shadow-lg)" }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

function PillButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="group -my-px flex h-11 items-center px-1 disabled:opacity-50"
    >
      <span className="flex h-8 items-center gap-1.5 rounded-full bg-surface-hi px-3 text-[12.5px] font-semibold text-fg transition-colors group-hover:text-accent">
        {children}
      </span>
    </button>
  );
}

function PillIcon({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="-ml-2 grid h-11 w-11 place-items-center rounded-full text-fg-3 transition-colors hover:text-fg"
    >
      <X size={15} aria-hidden />
    </button>
  );
}
