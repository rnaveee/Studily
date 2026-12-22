import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CameraOff, Film, Pause, Square, X } from "../../../components/icons";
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
import "./recording.css";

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
      <IndicatorBar>
        <CameraOff size={15} className="shrink-0 text-fg-3" aria-hidden />
        <span className="whitespace-nowrap">Camera is off</span>
        <BarButton onClick={() => void resumeCamera()} disabled={resuming}>
          {resuming ? "Starting…" : "Resume"}
        </BarButton>
        <BarIcon label="Stop recording this session" onClick={dismissInterrupted} />
      </IndicatorBar>
    );
  }

  if (phase !== "idle") {
    return (
      <IndicatorBar>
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
        <BarButton onClick={stopRecording} label="Stop recording">
          <Square size={11} fill="currentColor" strokeWidth={0} aria-hidden />
          Stop
        </BarButton>
      </IndicatorBar>
    );
  }

  if (leftover) {
    return (
      <IndicatorBar>
        <Film size={15} className="shrink-0 text-accent" aria-hidden />
        <span className="whitespace-nowrap">Unfinished recording</span>
        <BarButton onClick={() => setFinishing(leftover.sessionId)}>Open</BarButton>
        <BarIcon label="Delete unfinished recording" onClick={() => void discardLeftover(leftover.sessionId)} />
      </IndicatorBar>
    );
  }

  return null;
}

function barParent(): Element {
  const fullscreen = document.fullscreenElement;
  return fullscreen && fullscreen !== document.documentElement ? fullscreen : document.body;
}

function IndicatorBar({ children }: { children: ReactNode }) {
  const [parent, setParent] = useState(barParent);

  useEffect(() => {
    const onChange = () => setParent(barParent());
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-recording-bar", "");
    return () => root.removeAttribute("data-recording-bar");
  }, []);

  return createPortal(
    <div
      data-recording-indicator=""
      className="fixed inset-x-0 top-0 z-[120] border-b border-line bg-surface"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div
        role="status"
        className="flex h-[43px] items-center justify-center gap-2 px-3 text-[13px] font-semibold text-fg"
      >
        {children}
      </div>
    </div>,
    parent,
  );
}

function BarButton({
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
      className="group flex h-11 items-center px-1 disabled:opacity-50"
    >
      <span className="flex h-8 items-center gap-1.5 rounded-full bg-surface-hi px-3 text-[12.5px] font-semibold text-fg transition-colors group-hover:text-accent">
        {children}
      </span>
    </button>
  );
}

function BarIcon({ label, onClick }: { label: string; onClick: () => void }) {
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
