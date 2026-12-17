import type { EncodedFrame } from "./mp4";

export interface EncodeJob {
  canvas: HTMLCanvasElement;
  frames: number;
  fps: number;
  bitrate: number;
  paint: (index: number) => Promise<void>;
  onProgress: (fraction: number) => void;
}

const QUEUE = 4;
const KEYFRAME_SECONDS = 2;
const CODECS = [
  "avc1.42e01f",
  "avc1.42001f",
  "avc1.420028",
  "avc1.4d001f",
  "avc1.4d0028",
  "avc1.64001f",
  "avc1.640028",
];
const LEVEL_4_CODECS = CODECS.filter((codec) => codec.endsWith("28"));
const LEVEL_31_PIXELS = 1280 * 720;
const RECORDER_TYPES = [
  "video/mp4;codecs=avc1.42E01F",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function untilVisible() {
  while (document.hidden) await sleep(250);
}

export function recorderType(): string | undefined {
  return typeof MediaRecorder === "function" ? RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) : undefined;
}

async function encoderConfig({ canvas, fps, bitrate }: EncodeJob): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder !== "function" || typeof VideoFrame !== "function") return null;
  const { width, height } = canvas;
  for (const codec of width * height > LEVEL_31_PIXELS ? LEVEL_4_CODECS : CODECS) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: fps, avc: { format: "avc" } };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      continue;
    }
  }
  return null;
}

export async function encodeMp4(job: EncodeJob): Promise<Blob | null> {
  const config = await encoderConfig(job);
  if (!config) return null;
  const { muxMp4 } = await import("./mp4");
  const frames: EncodedFrame[] = [];
  let description: ArrayBuffer | null = null;
  let failure: unknown = null;
  let lastTimestamp = -1;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const source = metadata?.decoderConfig?.description;
      if (source && !description) {
        const bytes = ArrayBuffer.isView(source)
          ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
          : new Uint8Array(source);
        description = bytes.slice().buffer as ArrayBuffer;
      }
      if (chunk.timestamp <= lastTimestamp) failure ??= new Error("Frames came out of order");
      lastTimestamp = chunk.timestamp;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, key: chunk.type === "key" });
    },
    error: (error) => {
      failure = error;
    },
  });
  try {
    encoder.configure(config);
    const keyEvery = Math.round(job.fps * KEYFRAME_SECONDS);
    for (let i = 0; i < job.frames; i++) {
      await job.paint(i);
      while (encoder.encodeQueueSize > QUEUE && !failure) await sleep(4);
      if (failure) throw failure;
      const frame = new VideoFrame(job.canvas, {
        timestamp: Math.round((i * 1_000_000) / job.fps),
        duration: Math.round(1_000_000 / job.fps),
      });
      encoder.encode(frame, { keyFrame: i % keyEvery === 0 });
      frame.close();
      job.onProgress((i + 1) / job.frames);
    }
    await encoder.flush();
    if (failure) throw failure;
    if (!description || frames.length !== job.frames) throw new Error("The encoder returned an incomplete clip");
    return muxMp4({ frames, config: description, width: config.width, height: config.height, fps: job.fps });
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}
