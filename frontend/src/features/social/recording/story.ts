import { encodeMp4, recorderType, sleep, untilVisible } from "./encoder";
import { toJpeg } from "./frame";

const STORY = { width: 1080, height: 1920 };
const LIVE_STORY = { width: 720, height: 1280 };
const STILL_STORY = { width: 540, height: 960 };
const FPS = 30;
const BITRATE = 6_000_000;
const DECODE_QUEUE = 4;
const BACKDROP = { width: 54, height: 96 };
const BLUR_RADIUS = 3;
const BLUR_PASSES = 3;
const DIM = "rgba(8,9,14,0.5)";

type Progress = (fraction: number) => void;

function canvasOf(width: number, height: number, options?: CanvasRenderingContext2DSettings) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", options);
  if (!context) throw new Error("Canvas isn't available");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

function blurLines(from: Uint8ClampedArray, to: Uint8ClampedArray, lines: number, length: number, lineStep: number, step: number) {
  const span = BLUR_RADIUS * 2 + 1;
  for (let line = 0; line < lines; line++) {
    for (let channel = 0; channel < 3; channel++) {
      const base = line * lineStep + channel;
      const at = (i: number) => from[base + Math.min(length - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let i = -BLUR_RADIUS; i <= BLUR_RADIUS; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[base + i * step] = sum / span;
        sum += at(i + BLUR_RADIUS + 1) - at(i - BLUR_RADIUS);
      }
    }
  }
}

class StoryPainter {
  readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly backdrop = canvasOf(BACKDROP.width, BACKDROP.height, { alpha: false, willReadFrequently: true });

  constructor(size: { width: number; height: number }) {
    const { canvas, context } = canvasOf(size.width, size.height, { alpha: false });
    this.canvas = canvas;
    this.context = context;
  }

  paint(source: CanvasImageSource, width: number, height: number) {
    const { canvas, context, backdrop } = this;
    const cover = Math.max(BACKDROP.width / width, BACKDROP.height / height);
    const w = width * cover;
    const h = height * cover;
    backdrop.context.drawImage(source, (BACKDROP.width - w) / 2, (BACKDROP.height - h) / 2, w, h);
    const image = backdrop.context.getImageData(0, 0, BACKDROP.width, BACKDROP.height);
    const scratch = new Uint8ClampedArray(image.data);
    const row = BACKDROP.width * 4;
    for (let pass = 0; pass < BLUR_PASSES; pass++) {
      blurLines(image.data, scratch, BACKDROP.height, BACKDROP.width, row, 4);
      blurLines(scratch, image.data, BACKDROP.width, BACKDROP.height, 4, row);
    }
    backdrop.context.putImageData(image, 0, 0);
    context.drawImage(backdrop.canvas, 0, 0, canvas.width, canvas.height);
    context.fillStyle = DIM;
    context.fillRect(0, 0, canvas.width, canvas.height);

    const fit = Math.min(canvas.width / width, canvas.height / height);
    const fitted = height * fit;
    context.drawImage(source, (canvas.width - width * fit) / 2, (canvas.height - fitted) / 2, width * fit, fitted);
  }
}

async function reencode(clip: Blob, onProgress: Progress, signal: AbortSignal): Promise<Blob | null> {
  if (typeof VideoDecoder !== "function" || !clip.type.includes("mp4")) return null;
  const { demuxMp4 } = await import("./mp4");
  const source = demuxMp4(await clip.arrayBuffer());
  if (!source || !(await VideoDecoder.isConfigSupported(source.config)).supported) return null;

  const ready: VideoFrame[] = [];
  let failure: unknown = null;
  const decoder = new VideoDecoder({
    output: (frame) => ready.push(frame),
    error: (error) => {
      failure = error;
    },
  });
  const painter = new StoryPainter(STORY);
  let sent = 0;
  let flushed: Promise<void> | null = null;
  let drained = false;

  async function nextFrame(): Promise<VideoFrame | null> {
    while (ready.length === 0) {
      signal.throwIfAborted();
      if (failure) throw failure;
      if (drained) return null;
      if (sent < source!.chunks.length) {
        if (decoder.decodeQueueSize < DECODE_QUEUE) decoder.decode(new EncodedVideoChunk(source!.chunks[sent++]));
      } else {
        flushed ??= decoder.flush().then(
          () => {
            drained = true;
          },
          (error) => {
            failure = error;
          },
        );
      }
      if (ready.length === 0) await sleep(0);
    }
    return ready.shift()!;
  }

  let upcoming: VideoFrame | null = null;
  try {
    decoder.configure(source.config);
    upcoming = await nextFrame();
    if (!upcoming) return null;
    return await encodeMp4({
      canvas: painter.canvas,
      frames: Math.max(1, Math.round(source.seconds * FPS)),
      fps: FPS,
      bitrate: BITRATE,
      paint: async (index) => {
        signal.throwIfAborted();
        const until = ((index + 0.5) * 1_000_000) / FPS;
        let current: VideoFrame | null = null;
        while (upcoming && upcoming.timestamp <= until) {
          current?.close();
          current = upcoming;
          upcoming = null;
          upcoming = await nextFrame();
        }
        if (!current) return;
        painter.paint(current, current.displayWidth, current.displayHeight);
        current.close();
      },
      onProgress,
    });
  } finally {
    upcoming?.close();
    ready.forEach((frame) => frame.close());
    if (decoder.state !== "closed") decoder.close();
  }
}

async function replay(video: HTMLVideoElement, onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const type = recorderType();
  const painter = new StoryPainter(LIVE_STORY);
  if (!type || typeof painter.canvas.captureStream !== "function") throw new Error("This browser can't make videos");
  const draw = () => painter.paint(video, video.videoWidth, video.videoHeight);
  const stream = painter.canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE });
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
    await video.play();
    draw();
    recorder.start(1000);
    while (!video.ended) {
      signal.throwIfAborted();
      if (document.hidden) {
        recorder.pause();
        video.pause();
        await untilVisible();
        recorder.resume();
      }
      if (video.paused && !video.ended) await video.play();
      draw();
      if (Number.isFinite(video.duration)) onProgress(video.currentTime / video.duration);
      await sleep(1000 / FPS);
    }
    recorder.stop();
    await done;
    return new Blob(parts, { type: type.split(";")[0] });
  } finally {
    video.pause();
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }
}

async function openVideo(url: string): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("This browser can't play this clip"));
    video.src = url;
    video.load();
  });
  return video;
}

export async function renderStory(clip: Blob, onProgress: Progress, signal: AbortSignal): Promise<Blob> {
  const url = URL.createObjectURL(clip);
  try {
    const video = await openVideo(url);
    signal.throwIfAborted();
    if (video.videoHeight > video.videoWidth) return clip;
    const story = await reencode(clip, onProgress, signal).catch((error) => {
      if (signal.aborted) throw error;
      return null;
    });
    return story ?? (await replay(video, onProgress, signal));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function clipStill(clip: Blob): Promise<Blob> {
  const url = URL.createObjectURL(clip);
  try {
    const video = await openVideo(url);
    const { canvas, context } = canvasOf(video.videoWidth, video.videoHeight, { alpha: false });
    context.drawImage(video, 0, 0);
    return await toJpeg(canvas, 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function storyStill(still: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(still);
  try {
    const painter = new StoryPainter(STILL_STORY);
    painter.paint(bitmap, bitmap.width, bitmap.height);
    return await toJpeg(painter.canvas, 0.85);
  } finally {
    bitmap.close();
  }
}
