const SANS = '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif';
const MONO = '"SF Mono", "Fira Code", "Cascadia Code", ui-monospace, monospace';
const FACE = "#4f46e5";

export interface ClipLabel {
  name: string;
  avatarUrl: string | null;
  length: string | null;
  started: string | null;
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  try {
    const image = new Image();
    image.src = "/studily-3a.svg";
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

async function loadFace(url: string | null): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

function characters(text: string): string[] {
  if (typeof Intl.Segmenter !== "function") return Array.from(text);
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
}

function fit(context: CanvasRenderingContext2D, text: string, max: number): string {
  if (context.measureText(text).width <= max) return text;
  const kept = characters(text);
  while (kept.length > 1 && context.measureText(`${kept.join("")}…`).width > max) kept.pop();
  return `${kept.join("")}…`;
}

export async function buildOverlay(width: number, height: number, label: ClipLabel): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas isn't available");
  const [logo, face] = await Promise.all([loadLogo(), loadFace(label.avatarUrl)]);
  const unit = Math.min(width, height) / 720;
  const pad = 32 * unit;

  const shade = (from: number, to: number, strength: number) => {
    const gradient = context.createLinearGradient(0, from, 0, to);
    gradient.addColorStop(0, `rgba(8,9,14,${strength})`);
    gradient.addColorStop(1, "rgba(8,9,14,0)");
    context.fillStyle = gradient;
    context.fillRect(0, Math.min(from, to), width, Math.abs(to - from));
  };
  shade(height, height - 320 * unit, 0.75);

  context.shadowColor = "rgba(8,9,14,0.55)";
  context.shadowBlur = 8 * unit;
  context.fillStyle = "#ffffff";
  context.textAlign = "left";

  // Logo and avatar share one icon column (the avatar's ringed circle), so their centres line up
  // and both text lines start at the same x.
  const size = 84 * unit;
  const ring = 3 * unit;
  const column = size + ring * 2;
  const cx = pad + column / 2;
  const cy = height - pad - column / 2;
  const left = pad + column + 18 * unit;

  // The logo's artwork fills only the box (36,30)-(164,158) of its 200x200 viewBox, so scale and
  // place it by that box, not the padded viewBox.
  const art = 78 * unit;
  const logoScale = art / 128;
  const brandY = cy - column / 2 - 14 * unit - art / 2;
  if (logo) context.drawImage(logo, cx - 100 * logoScale, brandY - 94 * logoScale, 200 * logoScale, 200 * logoScale);
  context.textBaseline = "middle";
  context.font = `800 ${38 * unit}px ${MONO}`;
  context.fillText("Studily", logo ? left : pad, brandY);

  context.beginPath();
  context.arc(cx, cy, column / 2, 0, Math.PI * 2);
  context.fill();
  context.shadowColor = "transparent";
  context.save();
  context.beginPath();
  context.arc(cx, cy, size / 2, 0, Math.PI * 2);
  context.clip();
  if (face) {
    const scale = Math.max(size / face.width, size / face.height);
    const w = face.width * scale;
    const h = face.height * scale;
    context.drawImage(face, cx - w / 2, cy - h / 2, w, h);
    face.close();
  } else {
    context.fillStyle = FACE;
    context.fillRect(cx - size / 2, cy - size / 2, size, size);
    context.fillStyle = "#ffffff";
    context.font = `700 ${40 * unit}px ${SANS}`;
    context.textAlign = "center";
    context.fillText((characters(label.name.trim())[0] ?? "?").toUpperCase(), cx, cy + 2 * unit);
  }
  context.restore();

  const max = width - left - pad;
  context.shadowColor = "rgba(8,9,14,0.55)";
  context.fillStyle = "#ffffff";
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  if (label.length) {
    context.font = `700 ${36 * unit}px ${SANS}`;
    context.fillText(fit(context, label.length, max), left, label.started ? cy - 4 * unit : cy + 13 * unit);
  }
  if (label.started) {
    context.fillStyle = "rgba(255,255,255,0.86)";
    context.font = `500 ${25 * unit}px ${SANS}`;
    context.fillText(fit(context, label.started, max), left, label.length ? cy + 31 * unit : cy + 9 * unit);
  }
  return canvas;
}
