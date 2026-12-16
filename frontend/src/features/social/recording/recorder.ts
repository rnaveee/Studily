import { useSyncExternalStore } from "react";
import { toast } from "../../../lib/toast";
import type { StudySessionDto } from "../../../types";
import {
  cameraPermission,
  cameraProblem,
  cameraSupported,
  findWideLens,
  openCamera,
  problemText,
  setZoom,
  stopStream,
  trackFacing,
  type Facing,
  type Lens,
} from "./camera";
import { FramePainter, toJpeg } from "./frame";
import {
  addFrame,
  clearRecordings,
  dropFrames,
  frameKeys,
  listRecordings,
  openStore,
  removeRecording,
  saveRecording,
  type RecordingMeta,
} from "./store";

export type RecorderPhase = "idle" | "recording" | "paused" | "waiting" | "interrupted";

export interface RecorderState {
  phase: RecorderPhase;
  sessionId: number | null;
  resuming: boolean;
  leftover: { sessionId: number; startedAt: string } | null;
}

export interface FinishedMedia {
  video: Blob | null;
  poster: Blob | null;
  photo: Blob | null;
  width: number;
  height: number;
  durationMs: number;
}

export interface PreparedCamera {
  stream: MediaStream;
  deviceId: string | null;
  facing: Facing | null;
  lens: Lens;
}

interface ActiveRecording {
  meta: RecordingMeta;
  stream: MediaStream;
  track: MediaStreamTrack;
  video: HTMLVideoElement;
  painter: FramePainter;
  paused: boolean;
  busy: boolean;
  failures: number;
  nextAt: number;
  release: () => void;
}

const MARKER = "studily.recordings";
const LOCK = "studily-recording";
const FIRST_INTERVAL_MS = 1000;
const MAX_FRAMES = 1500;
const MAX_BYTES = 160 * 1024 * 1024;
const MAX_FAILURES = 5;
const WARM_UP_MS = 1500;
const GRAB_TIMEOUT_MS = 3000;
const JPEG_QUALITY = 0.72;
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export const MIN_FRAMES = 10;

const IDLE: RecorderState = { phase: "idle", sessionId: null, resuming: false, leftover: null };

let state = IDLE;
let userId: number | null = null;
let accountRun = 0;
let prepared: PreparedCamera | null = null;
let active: ActiveRecording | null = null;
let sessionPaused = false;
const listeners = new Set<() => void>();
const recordings = new Map<number, RecordingMeta>();
const finished = new Map<number, FinishedMedia>();
const saved = new Set<number>();
const seenLive = new Set<number>();

function update(patch: Partial<RecorderState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function useRecorder(): RecorderState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => IDLE,
  );
}

function readMarker(): boolean {
  try {
    return localStorage.getItem(MARKER) !== null;
  } catch {
    return true;
  }
}

function writeMarker(on: boolean) {
  try {
    if (on) localStorage.setItem(MARKER, "1");
    else localStorage.removeItem(MARKER);
  } catch {
    return;
  }
}

export function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    cameraSupported() &&
    typeof indexedDB !== "undefined" &&
    (typeof VideoEncoder === "function" || typeof MediaRecorder === "function")
  );
}

export async function checkStorage(): Promise<void> {
  await openStore();
}

export function prepareCamera(camera: PreparedCamera) {
  if (prepared && prepared.stream !== camera.stream) stopStream(prepared.stream);
  prepared = camera;
}

export function discardPrepared(): void {
  stopStream(prepared?.stream);
  prepared = null;
}

export function beginRecording(session: StudySessionDto): void {
  const camera = prepared;
  prepared = null;
  if (!camera) return;
  if (userId === null || !camera.stream.active) {
    stopStream(camera.stream);
    toast.error("Your camera turned off, so this session isn't being recorded.");
    return;
  }
  const now = Date.now();
  const meta: RecordingMeta = {
    sessionId: session.id,
    userId,
    startedAt: session.startedAt,
    createdAt: now,
    updatedAt: now,
    intervalMs: FIRST_INTERVAL_MS,
    nextSeq: 0,
    count: 0,
    bytes: 0,
    landscape: 0,
    portrait: 0,
    deviceId: camera.deviceId,
    facing: camera.facing,
    lens: camera.lens,
    stopped: false,
  };
  sessionPaused = false;
  seenLive.add(session.id);
  writeMarker(true);
  start(meta, camera);
}

export function hasRecording(sessionId: number): boolean {
  return (recordings.get(sessionId)?.count ?? 0) >= MIN_FRAMES;
}

export function getRecording(sessionId: number): RecordingMeta | null {
  return recordings.get(sessionId) ?? null;
}

export function getLiveCamera(sessionId: number): { stream: MediaStream; lens: Lens } | null {
  return active?.meta.sessionId === sessionId ? { stream: active.stream, lens: active.meta.lens } : null;
}

function start(meta: RecordingMeta, camera: PreparedCamera) {
  turnOff();
  try {
    const track = camera.stream.getVideoTracks()[0];
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    video.style.cssText =
      "position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1";
    video.srcObject = camera.stream;
    document.body.appendChild(video);
    video.play().catch(() => {});

    const recording: ActiveRecording = {
      meta,
      stream: camera.stream,
      track,
      video,
      painter: new FramePainter(camera.lens),
      paused: false,
      busy: false,
      failures: 0,
      nextAt: performance.now(),
      release: () => {},
    };
    recordings.set(meta.sessionId, meta);
    active = recording;
    recording.release = attach(recording);
    update({ phase: track.muted ? "waiting" : "recording", sessionId: meta.sessionId, resuming: false, leftover: null });
    if (sessionPaused) setPaused(recording, true);
    saveRecording({ ...meta }).catch(() => {});
  } catch {
    stopStream(camera.stream);
    turnOff();
    toast.error("Recording couldn't start. Your session is still running.");
  }
}

function attach(recording: ActiveRecording): () => void {
  const { track } = recording;
  const onMute = () => refreshPhase(recording);
  const onUnmute = () => {
    recording.nextAt = performance.now() + WARM_UP_MS;
    refreshPhase(recording);
  };
  const onEnded = () => {
    if (active === recording) recover(recording, false);
  };
  const onVisible = () => {
    if (document.hidden || active !== recording) return;
    void wake.request();
    recording.video.play().catch(() => {});
    if (track.readyState === "ended") recover(recording, true);
  };
  const wake = screenWakeLock();
  const stopTicking = everySecond(() => void capture(recording));
  const unlock = holdLock(recording.meta.sessionId);
  track.addEventListener("mute", onMute);
  track.addEventListener("unmute", onUnmute);
  track.addEventListener("ended", onEnded);
  document.addEventListener("visibilitychange", onVisible);
  void wake.request();
  return () => {
    stopTicking();
    unlock();
    wake.release();
    track.removeEventListener("mute", onMute);
    track.removeEventListener("unmute", onUnmute);
    track.removeEventListener("ended", onEnded);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

function screenWakeLock() {
  let sentinel: WakeLockSentinel | null = null;
  let released = false;
  let asking = false;
  return {
    async request() {
      if (!("wakeLock" in navigator) || asking || released || document.hidden) return;
      if (sentinel && !sentinel.released) return;
      asking = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (released) void next.release();
        else sentinel = next;
      } catch {
        sentinel = null;
      } finally {
        asking = false;
      }
    },
    release() {
      released = true;
      sentinel?.release().catch(() => {});
      sentinel = null;
    },
  };
}

function everySecond(tick: () => void): () => void {
  let worker: Worker | null = null;
  let timer: number | null = null;
  const useTimer = () => {
    worker?.terminate();
    worker = null;
    if (timer === null) timer = window.setInterval(tick, 1000);
  };
  try {
    worker = new Worker(new URL("./tick.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = tick;
    worker.onerror = useTimer;
  } catch {
    useTimer();
  }
  return () => {
    worker?.terminate();
    worker = null;
    if (timer !== null) window.clearInterval(timer);
    timer = null;
  };
}

function holdLock(sessionId: number): () => void {
  if (!navigator.locks) return () => {};
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  navigator.locks.request(`${LOCK}-${sessionId}`, () => held).catch(() => {});
  return () => release();
}

async function recordingElsewhere(sessionId: number): Promise<boolean> {
  if (!navigator.locks) return false;
  try {
    const { held } = await navigator.locks.query();
    return (held ?? []).some((lock) => lock.name === `${LOCK}-${sessionId}`);
  } catch {
    return false;
  }
}

function refreshPhase(recording: ActiveRecording) {
  if (active !== recording) return;
  update({ phase: recording.paused ? "paused" : recording.track.muted ? "waiting" : "recording" });
}

function turnOff() {
  const recording = active;
  if (!recording) return;
  active = null;
  recording.release();
  stopStream(recording.stream);
  recording.video.srcObject = null;
  recording.video.remove();
}

async function grabBitmap(track: MediaStreamTrack): Promise<ImageBitmap | null> {
  if (typeof ImageCapture !== "function") return null;
  const source = new ImageCapture(track) as ImageCapture & { grabFrame?: () => Promise<ImageBitmap> };
  if (!source.grabFrame) return null;
  const frame: Promise<ImageBitmap | null> = source.grabFrame().catch(() => null);
  let late = false;
  const timeout = new Promise<null>((resolve) =>
    window.setTimeout(() => {
      late = true;
      resolve(null);
    }, GRAB_TIMEOUT_MS),
  );
  void frame.then((bitmap) => late && bitmap?.close());
  return Promise.race([frame, timeout]);
}

async function grab(recording: ActiveRecording): Promise<boolean> {
  const { video, track, painter } = recording;
  const bitmap = document.hidden ? await grabBitmap(track) : null;
  if (bitmap) {
    painter.paint(bitmap, bitmap.width, bitmap.height);
    bitmap.close();
    return true;
  }
  if (video.paused) video.play().catch(() => {});
  if (video.readyState < 2 || video.videoWidth < 2) return false;
  painter.paint(video, video.videoWidth, video.videoHeight);
  return true;
}

async function capture(recording: ActiveRecording) {
  const { track, meta } = recording;
  const now = performance.now();
  if (active !== recording || recording.busy || recording.paused) return;
  if (track.muted || track.readyState !== "live" || now < recording.nextAt - 50) return;
  recording.busy = true;
  recording.nextAt = Math.max(recording.nextAt + meta.intervalMs, now + meta.intervalMs / 2);
  try {
    if (!(await grab(recording))) return;
    const { canvas } = recording.painter;
    const { width, height } = canvas;
    const data = await (await toJpeg(canvas, JPEG_QUALITY)).arrayBuffer();
    if (active !== recording || recording.paused) return;
    const next: RecordingMeta = {
      ...meta,
      updatedAt: Date.now(),
      nextSeq: meta.nextSeq + 1,
      count: meta.count + 1,
      bytes: meta.bytes + data.byteLength,
      landscape: meta.landscape + (width >= height ? 1 : 0),
      portrait: meta.portrait + (width < height ? 1 : 0),
    };
    await addFrame(next, meta.nextSeq, { width, height, data });
    if (recordings.get(meta.sessionId) !== meta) return;
    commit(meta, next);
    recording.failures = 0;
    if (meta.count >= MAX_FRAMES || meta.bytes >= MAX_BYTES) await thin(meta);
  } catch (error) {
    await onCaptureError(recording, error);
  } finally {
    recording.busy = false;
  }
}

function commit(meta: RecordingMeta, next: RecordingMeta) {
  Object.assign(meta, next, { stopped: meta.stopped });
}

async function thin(meta: RecordingMeta) {
  const keys = await frameKeys(meta.sessionId);
  const drop = keys.filter((_, i) => i % 2 === 1);
  const left = keys.length - drop.length;
  const share = keys.length > 0 ? left / keys.length : 1;
  const next: RecordingMeta = {
    ...meta,
    intervalMs: meta.intervalMs * 2,
    count: left,
    bytes: Math.round(meta.bytes * share),
    landscape: Math.round(meta.landscape * share),
    portrait: Math.round(meta.portrait * share),
  };
  await dropFrames(next, drop);
  commit(meta, next);
}

async function onCaptureError(recording: ActiveRecording, error: unknown) {
  if (active !== recording) return;
  recording.failures++;
  const full = error instanceof DOMException && error.name === "QuotaExceededError";
  if (full && recording.meta.count >= MIN_FRAMES * 2) await thin(recording.meta).catch(() => {});
  if (recording.failures < MAX_FAILURES || active !== recording) return;
  endCapture();
  toast.error(
    full
      ? "Recording stopped because this device is out of space. Your session is still running."
      : "Recording stopped because something went wrong. Your session is still running.",
  );
}

function recover(recording: ActiveRecording, returning: boolean) {
  turnOff();
  update({ phase: "interrupted", resuming: false });
  if (!document.hidden) {
    if (returning) void resumeIfAllowed();
    return;
  }
  const retry = () => {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", retry);
    if (state.sessionId === recording.meta.sessionId) void resumeIfAllowed();
  };
  document.addEventListener("visibilitychange", retry);
}

async function resumeIfAllowed() {
  if ((await cameraPermission())?.state === "granted") await reopen(false);
}

async function reopen(tell: boolean) {
  const sessionId = state.sessionId;
  const meta = sessionId === null ? undefined : recordings.get(sessionId);
  if (!meta || active || state.resuming || state.phase !== "interrupted") return;
  update({ resuming: true });
  try {
    if (await recordingElsewhere(meta.sessionId)) {
      if (tell) toast.info("This session is already being recorded in another tab.");
      return;
    }
    const stored = (await listRecordings()).find((found) => found.sessionId === meta.sessionId);
    if (!stored) return;
    Object.assign(meta, stored, { stopped: meta.stopped });
    const stream = await openCamera(meta);
    const current = state.phase === "interrupted" && state.sessionId === meta.sessionId && !active;
    if (!current || recordings.get(meta.sessionId) !== meta) {
      stopStream(stream);
      return;
    }
    const track = stream.getVideoTracks()[0];
    if (meta.lens === "wide") {
      const wide = await findWideLens(track);
      if (wide.kind === "zoom") await setZoom(track, wide.zoom).catch(() => {});
    }
    if (state.phase !== "interrupted" || active || recordings.get(meta.sessionId) !== meta) {
      stopStream(stream);
      return;
    }
    start(meta, { stream, deviceId: meta.deviceId, facing: trackFacing(track) ?? meta.facing, lens: meta.lens });
  } catch (error) {
    if (tell) toast.error(problemText(cameraProblem(error)));
  } finally {
    if (state.resuming) update({ resuming: false });
  }
}

export function resumeCamera(): Promise<void> {
  return reopen(true);
}

function endCapture() {
  const sessionId = state.sessionId;
  turnOff();
  const meta = sessionId === null ? undefined : recordings.get(sessionId);
  if (meta) {
    meta.stopped = true;
    saveRecording({ ...meta }).catch(() => {});
  }
  update({ phase: "idle", sessionId: null, resuming: false });
}

export function stopRecording() {
  const enough = state.sessionId !== null && hasRecording(state.sessionId);
  endCapture();
  toast.info(
    enough ? "Recording stopped. You'll get your clip when the session ends." : "Recording stopped.",
  );
}

export function dismissInterrupted() {
  if (state.phase === "interrupted") endCapture();
}

function setPaused(recording: ActiveRecording, paused: boolean) {
  if (recording.paused === paused) return;
  recording.paused = paused;
  recording.track.enabled = !paused;
  if (!paused) {
    recording.nextAt = performance.now() + WARM_UP_MS;
    recording.video.play().catch(() => {});
  }
  refreshPhase(recording);
}

export function haltCamera() {
  discardPrepared();
  if (!active) return;
  turnOff();
  update({ phase: "interrupted", resuming: false });
}

export function syncSession(session: StudySessionDto | null) {
  if (session) {
    const { id } = session;
    seenLive.add(id);
    if (state.leftover) update({ leftover: null });
    sessionPaused = session.userPausedAt !== null || session.status !== "ACTIVE";
    if (active && active.meta.sessionId === id) {
      setPaused(active, sessionPaused);
      return;
    }
    if (state.sessionId !== null && state.sessionId !== id) {
      turnOff();
      update({ phase: "idle", sessionId: null, resuming: false });
    }
    const meta = recordings.get(id);
    if (active || !meta || meta.stopped || state.sessionId === id) return;
    void recordingElsewhere(id).then((elsewhere) => {
      if (elsewhere || active || state.phase !== "idle" || recordings.get(id) !== meta || meta.stopped) return;
      update({ phase: "interrupted", sessionId: id });
    });
    return;
  }

  if (state.sessionId !== null) {
    turnOff();
    update({ phase: "idle", sessionId: null, resuming: false });
  }
  for (const meta of [...recordings.values()]) {
    if (meta.count < MIN_FRAMES) void discardIfShort(meta);
  }
  const waiting = [...recordings.values()]
    .filter((meta) => !seenLive.has(meta.sessionId))
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (waiting) update({ leftover: { sessionId: waiting.sessionId, startedAt: waiting.startedAt } });
}

async function discardIfShort(meta: RecordingMeta) {
  try {
    const stored = (await listRecordings()).find((found) => found.sessionId === meta.sessionId);
    if (stored && stored.count >= MIN_FRAMES) {
      Object.assign(meta, stored, { stopped: meta.stopped });
      return;
    }
  } catch {
    return;
  }
  await discardRecording(meta.sessionId);
}

export async function syncAccount(nextUserId: number | null): Promise<void> {
  const run = ++accountRun;
  if (nextUserId !== userId) {
    discardPrepared();
    turnOff();
    recordings.clear();
    finished.clear();
    saved.clear();
    seenLive.clear();
    update(IDLE);
  }
  userId = nextUserId;
  if (!readMarker()) return;
  try {
    if (nextUserId === null) {
      await clearRecordings();
      writeMarker(false);
      return;
    }
    const metas = await listRecordings();
    if (run !== accountRun) return;
    const now = Date.now();
    for (const meta of metas) {
      if (meta.userId !== nextUserId || now - meta.updatedAt > KEEP_MS) {
        await removeRecording(meta.sessionId);
        continue;
      }
      if (meta.updatedAt > now) {
        meta.updatedAt = now;
        await saveRecording(meta);
      }
      if (run === accountRun && !recordings.has(meta.sessionId)) recordings.set(meta.sessionId, meta);
    }
  } catch {
    return;
  }
}

export async function discardRecording(sessionId: number): Promise<void> {
  recordings.delete(sessionId);
  finished.delete(sessionId);
  saved.delete(sessionId);
  if (state.leftover?.sessionId === sessionId) update({ leftover: null });
  try {
    await removeRecording(sessionId);
    if (recordings.size === 0 && (await listRecordings()).length === 0) writeMarker(false);
  } catch {
    return;
  }
}

export function getFinishedMedia(sessionId: number): FinishedMedia | null {
  return finished.get(sessionId) ?? null;
}

export function setFinishedMedia(sessionId: number, media: FinishedMedia) {
  finished.set(sessionId, media);
  saved.delete(sessionId);
}

export function markMediaSaved(sessionId: number) {
  saved.add(sessionId);
}

export function isMediaSaved(sessionId: number): boolean {
  return saved.has(sessionId);
}
