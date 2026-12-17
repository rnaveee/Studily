import { encodeMp4, recorderType, sleep, untilVisible } from "./encoder";
import { toJpeg } from "./frame";
import { buildOverlay, type ClipLabel } from "./overlay";
import { frameKeys, readFrame, type RecordingMeta, type StoredFrame } from "./store";

export interface RenderedClip {
  video: Blob;
  poster: Blob;
  width: number;
  height: number;
  durationMs: number;
}

interface RenderJob {
  sessionId: number;
  keys: number[];
  width: number;
  height: number;
  fps: number;
  overlay: HTMLCanvasElement;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}

const FPS = 30;
const MIN_FPS = 8;
const CLIP_FRAMES = 900;
const SHORT_CLIP_SECONDS = 3;
const TARGET_BYTES = 15 * 1024 * 1024;
const LIMIT_BYTES = 25 * 1024 * 1024;
const MAX_BITRATE = 4_000_000;
const ATTEMPTS = 3;

function pickEvenly(keys: number[], count: number): number[] {
  if (keys.length <= count) return keys;
  const step = (keys.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => keys[Math.round(i * step)]);
}

async function clipSize(meta: RecordingMeta, keys: number[]): Promise<{ width: number; height: number }> {
  const landscape = meta.landscape >= meta.portrait;
  let first: StoredFrame | undefined;
  for (const key of keys) {
    const frame = await readFrame(meta.sessionId, key);
    if (!frame) continue;
    first ??= frame;
    if (frame.width >= frame.height === landscape) return frame;
  }
  if (!first) throw new Error("No frames to render");
  return first;
}

class ClipPainter {
  readonly canvas = document.createElement("canvas");
  private readonly context: CanvasRenderingContext2D;

  constructor(private readonly job: RenderJob) {
    this.canvas.width = job.width;
    this.canvas.height = job.height;
    const context = this.canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas isn't available");
    this.context = context;
  }

  async paint(index: number) {
    const { job, context } = this;
    job.signal.throwIfAborted();
    const frame = await readFrame(job.sessionId, job.keys[index]);
    const bitmap = frame
      ? await createImageBitmap(new Blob([frame.data], { type: "image/jpeg" })).catch(() => null)
      : null;
    if (!bitmap) return;
    const { width, height } = job;
    const turned = bitmap.width >= bitmap.height !== width >= height;
    const ratios = [width / bitmap.width, height / bitmap.height];
    const scale = turned ? Math.min(...ratios) : Math.max(...ratios);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    context.fillStyle = "#08090e";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
    bitmap.close();
    context.drawImage(job.overlay, 0, 0);
  }
}

async function recordLive(job: RenderJob, bitrate: number): Promise<Blob> {
  const type = recorderType();
  const painter = new ClipPainter(job);
  if (!type || typeof painter.canvas.captureStream !== "function") throw new Error("This browser can't make videos");
  await painter.paint(0);
  const stream = painter.canvas.captureStream(job.fps);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate });
  const parts: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) parts.push(event.data);
  };
  const done = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("The recorder stopped"));
  });
  done.catch(() => {});
  try {
    recorder.start(1000);
    let start = performance.now();
    for (let i = 0; i < job.keys.length; i++) {
      if (document.hidden && recorder.state === "recording") {
        const hiddenAt = performance.now();
        recorder.pause();
        await untilVisible();
        recorder.resume();
        start += performance.now() - hiddenAt;
      }
      await painter.paint(i);
      const wait = start + ((i + 1) * 1000) / job.fps - performance.now();
      if (wait > 0) await sleep(wait);
      job.onProgress((i + 1) / job.keys.length);
    }
    recorder.stop();
    await done;
    return new Blob(parts, { type: type.split(";")[0] });
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }
}

async function encodeClip(job: RenderJob): Promise<Blob> {
  const seconds = job.keys.length / job.fps;
  let bitrate = Math.round(Math.min(MAX_BITRATE, (TARGET_BYTES * 0.85 * 8) / seconds));
  let best: Blob | null = null;
  let live = false;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    let video: Blob | null = null;
    if (!live) {
      try {
        const painter = new ClipPainter(job);
        video = await encodeMp4({
          canvas: painter.canvas,
          frames: job.keys.length,
          fps: job.fps,
          bitrate,
          paint: (index) => painter.paint(index),
          onProgress: job.onProgress,
        });
      } catch (error) {
        if (job.signal.aborted) throw error;
      }
      live = video === null;
    }
    video ??= await recordLive(job, bitrate);
    if (!best || video.size < best.size) best = video;
    if (best.size <= (live ? LIMIT_BYTES : TARGET_BYTES)) return best;
    bitrate = Math.round(bitrate * Math.min(0.7, (TARGET_BYTES * 0.8) / video.size));
  }
  if (best && best.size <= LIMIT_BYTES) return best;
  throw new Error("The clip came out too large");
}

export async function renderClip(
  meta: RecordingMeta,
  label: ClipLabel,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<RenderedClip> {
  const keys = pickEvenly(await frameKeys(meta.sessionId), CLIP_FRAMES);
  const { width, height } = await clipSize(meta, keys);
  const fps = Math.max(MIN_FPS, Math.min(FPS, Math.round(keys.length / SHORT_CLIP_SECONDS)));
  const overlay = await buildOverlay(width, height, label);
  const job: RenderJob = { sessionId: meta.sessionId, keys, width, height, fps, overlay, onProgress, signal };
  const video = await encodeClip(job);
  const still = new ClipPainter(job);
  await still.paint(Math.floor(keys.length / 2));
  return {
    video,
    poster: await toJpeg(still.canvas, 0.85),
    width,
    height,
    durationMs: Math.round((keys.length * 1000) / fps),
  };
}
