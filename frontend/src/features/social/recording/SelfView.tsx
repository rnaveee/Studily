import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { CameraOff, Eye, EyeOff, Pause } from "../../../components/icons";
import type { StudySessionDto } from "../../../types";
import { useIsDesktop } from "../../../lib/useIsDesktop";
import CameraBubble from "./CameraBubble";
import CameraPreview from "./CameraPreview";
import { getLiveCamera, resumeCamera, useRecorder, type RecorderPhase } from "./recorder";
import "./recording.css";

const HIDDEN_KEY = "studily.recording.selfViewHidden";

const TEXT: Record<Exclude<RecorderPhase, "idle">, { title: string; note: string }> = {
  recording: { title: "Your camera", note: "Only you can see this." },
  paused: { title: "Recording paused", note: "It starts again when your session does." },
  waiting: { title: "Waiting for camera", note: "Another app may be using it." },
  interrupted: { title: "Camera is off", note: "Nothing is being recorded." },
};

const BUBBLE_TEXT = { paused: "Paused", waiting: "Waiting", interrupted: "Camera is off" };

const listeners = new Set<() => void>();
let hidden: boolean | null = null;
let fullscreen = false;

function readHidden(): boolean {
  if (hidden === null) {
    try {
      hidden = localStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
      hidden = false;
    }
  }
  return hidden;
}

function setHidden(next: boolean) {
  hidden = next;
  try {
    localStorage.setItem(HIDDEN_KEY, next ? "1" : "0");
  } catch {
    void 0;
  }
  listeners.forEach((listener) => listener());
}

function setFullscreen(next: boolean) {
  fullscreen = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useHidden(): boolean {
  return useSyncExternalStore(subscribe, readHidden, () => false);
}

function useSessionFullscreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => fullscreen,
    () => false,
  );
}

export function PhoneCamera() {
  const { phase, sessionId } = useRecorder();
  const { pathname } = useLocation();
  const tucked = useHidden();
  const covering = useSessionFullscreen();
  const desktop = useIsDesktop();
  if (desktop || phase === "idle" || sessionId === null) return null;

  const camera = phase === "recording" ? getLiveCamera(sessionId) : null;

  return (
    <CameraBubble
      page={pathname}
      fullscreen={covering}
      tucked={tucked}
      onTuck={setHidden}
      live={camera !== null}
    >
      {camera ? (
        <CameraPreview stream={camera.stream} lens={camera.lens} label="Your camera" badge={false} />
      ) : (
        <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 px-2 text-center text-[11.5px] font-medium leading-tight">
          {phase === "paused" ? <Pause size={22} aria-hidden /> : <CameraOff size={22} aria-hidden />}
          {BUBBLE_TEXT[phase as "paused" | "waiting" | "interrupted"]}
        </span>
      )}
    </CameraBubble>
  );
}

export default function SelfView({
  session,
  large = false,
  covered = false,
}: {
  session: StudySessionDto;
  large?: boolean;
  covered?: boolean;
}) {
  const { phase, sessionId, resuming } = useRecorder();
  const tucked = useHidden();
  const desktop = useIsDesktop();

  useEffect(() => {
    if (!large) return;
    setFullscreen(true);
    return () => setFullscreen(false);
  }, [large]);

  if (!desktop || phase === "idle" || sessionId !== session.id || session.roomCode) return null;

  const camera = phase === "recording" ? getLiveCamera(session.id) : null;

  if (tucked) {
    return (
      <div className={`flex ${large ? "justify-center" : "mt-3"}`}>
        <button
          type="button"
          onClick={() => setHidden(false)}
          className="btn btn-ghost"
          style={{ minHeight: 44 }}
        >
          <Eye size={15} aria-hidden />
          Show my camera
        </button>
      </div>
    );
  }

  const { title, note } = TEXT[phase];

  return (
    <div data-self-view={large ? "large" : "small"} className={large ? "" : "mt-4"}>
      <div className="self-view-box relative shrink-0 overflow-hidden rounded-xl bg-surface-hi">
        {camera ? (
          <LiveView camera={camera} covered={covered} />
        ) : (
          <span
            className={`absolute inset-0 grid place-items-center rounded-xl border border-line text-fg-3 ${
              large ? "bg-surface" : ""
            }`}
          >
            {phase === "paused" ? (
              <Pause size={large ? 36 : 24} aria-hidden />
            ) : (
              <CameraOff size={large ? 36 : 24} aria-hidden />
            )}
          </span>
        )}
      </div>
      <div className="self-view-info min-w-0">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-fg">{title}</p>
          <p className="mt-0.5 text-[12px] leading-snug text-fg-3">{note}</p>
        </div>
        <div className="self-view-actions flex flex-wrap items-center gap-x-4">
          {phase === "interrupted" && (
            <button
              type="button"
              onClick={() => void resumeCamera()}
              disabled={resuming}
              className="btn btn-soft"
              style={{ minHeight: 44 }}
            >
              {resuming ? "Starting…" : "Resume recording"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Hide my camera"
            className="-ml-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-fg-3 transition-colors hover:bg-surface-hi hover:text-fg"
          >
            <EyeOff size={14} aria-hidden />
            Hide
          </button>
        </div>
      </div>
    </div>
  );
}

function LiveView({
  camera,
  covered,
}: {
  camera: NonNullable<ReturnType<typeof getLiveCamera>>;
  covered: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (typeof IntersectionObserver !== "function") {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1].isIntersecting));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="absolute inset-0 bg-black">
      {onScreen && !covered && (
        <CameraPreview stream={camera.stream} lens={camera.lens} label="Your camera" badge={false} />
      )}
    </div>
  );
}
