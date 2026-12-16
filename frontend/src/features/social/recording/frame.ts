import type { Lens } from "./camera";

const BULGE = 0.5;
const FULL = { short: 720, long: 1280 };
const EFFECT = { short: 540, long: 960 };

interface LensMap {
  width: number;
  height: number;
  offsets: Uint32Array;
  weightX: Uint8Array;
  weightY: Uint8Array;
}

function buildLensMap(width: number, height: number): LensMap {
  const offsets = new Uint32Array(width * height);
  const weightX = new Uint8Array(width * height);
  const weightY = new Uint8Array(width * height);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const corner = cx * cx + cy * cy;
  for (let y = 0, i = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++, i++) {
      const dx = x - cx;
      const stretch = (1 + (BULGE * (dx * dx + dy * dy)) / corner) / (1 + BULGE);
      const sx = Math.min(width - 1.001, Math.max(0, cx + dx * stretch));
      const sy = Math.min(height - 1.001, Math.max(0, cy + dy * stretch));
      const left = Math.floor(sx);
      const top = Math.floor(sy);
      offsets[i] = (top * width + left) * 4;
      weightX[i] = Math.round((sx - left) * 255);
      weightY[i] = Math.round((sy - top) * 255);
    }
  }
  return { width, height, offsets, weightX, weightY };
}

function bend(source: ImageData, target: ImageData, map: LensMap) {
  const from = source.data;
  const to = target.data;
  const row = map.width * 4;
  for (let i = 0, o = 0; i < map.offsets.length; i++, o += 4) {
    const at = map.offsets[i];
    const wx = map.weightX[i];
    const wy = map.weightY[i];
    for (let c = 0; c < 3; c++) {
      const top = from[at + c] * (255 - wx) + from[at + 4 + c] * wx;
      const bottom = from[at + row + c] * (255 - wx) + from[at + row + 4 + c] * wx;
      to[o + c] = (top * (255 - wy) + bottom * wy) / 65025;
    }
    to[o + 3] = 255;
  }
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

export function fitSize(width: number, height: number, limit = FULL): { width: number; height: number } {
  const scale = Math.min(1, limit.short / Math.min(width, height), limit.long / Math.max(width, height));
  return { width: even(width * scale), height: even(height * scale) };
}

export class FramePainter {
  readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly limit: { short: number; long: number };
  private map: LensMap | null = null;
  private output: ImageData | null = null;

  constructor(
    private readonly lens: Lens,
    canvas = document.createElement("canvas"),
    limit?: { short: number; long: number },
  ) {
    const context = canvas.getContext("2d", { willReadFrequently: lens === "fisheye" });
    if (!context) throw new Error("Canvas isn't available");
    this.canvas = canvas;
    this.context = context;
    this.limit = limit ?? (lens === "fisheye" ? EFFECT : FULL);
  }

  paint(source: CanvasImageSource, sourceWidth: number, sourceHeight: number) {
    const { width, height } = fitSize(sourceWidth, sourceHeight, this.limit);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.context.drawImage(source, 0, 0, width, height);
    if (this.lens !== "fisheye") return;
    if (!this.map || !this.output || this.map.width !== width || this.map.height !== height) {
      this.map = buildLensMap(width, height);
      this.output = this.context.createImageData(width, height);
    }
    bend(this.context.getImageData(0, 0, width, height), this.output, this.map);
    this.context.putImageData(this.output, 0, 0);
  }
}

export function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Frame couldn't be encoded"))),
      "image/jpeg",
      quality,
    );
  });
}
