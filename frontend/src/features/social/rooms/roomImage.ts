import { drawAvatar, fitText, loadImage } from "../../support/storyImage";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import type { Room, RoomMember } from "./types";

const W = 1080;
const PAD = 72;
const TOP = 340;
const ROW = 330;
const AVATAR = 180;
const MIN_H = 1080;
const FOOT = 110;

const BG = "#111116";
const INK = "#ffffff";
const MUTED = "#b4b8e0";
const ACCENT = "#7c83f3";

const SANS = '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif';
const MONO = '"SF Mono", "Fira Code", "Cascadia Code", ui-monospace, monospace';

export function cardMembers(room: Room, meId: number | undefined): RoomMember[] {
  return room.members
    .filter((m) => m.minutes > 0 || m.inRoom || m.userId === meId)
    .sort((a, b) => b.minutes - a.minutes);
}

function columnsFor(count: number): number {
  if (count <= 2) return count;
  if (count === 4) return 2;
  return count > 12 ? 4 : 3;
}

export async function renderRoomCard(members: RoomMember[], date: Date): Promise<Blob> {
  const columns = Math.max(1, columnsFor(members.length));
  const rows = Math.ceil(members.length / columns);
  const height = Math.max(MIN_H, TOP + rows * ROW + FOOT);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  if (document.fonts?.ready) await document.fonts.ready;

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, height);
  for (const [x, y, r, a] of [
    [W * 0.1, 120, 620, 0.26],
    [W * 0.95, height * 0.9, 640, 0.2],
  ] as const) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(85,72,200,${a})`);
    glow.addColorStop(1, "rgba(85,72,200,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, height);
  }

  const mark = await loadImage("/studily-3a.svg");
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  if (mark) ctx.drawImage(mark, PAD - 14, 50, 92, 92);
  ctx.fillStyle = INK;
  ctx.font = `800 48px ${MONO}`;
  ctx.fillText("Studily", mark ? PAD + 86 : PAD, 114);

  ctx.textAlign = "right";
  ctx.fillStyle = MUTED;
  ctx.font = `600 32px ${SANS}`;
  ctx.fillText(
    date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }),
    W - PAD,
    108,
  );

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `800 68px ${SANS}`;
  ctx.fillText(members.length > 1 ? "We studied together" : "Study session", W / 2, 250);

  const cell = (W - PAD * 2) / columns;
  const top = TOP + (height - TOP - FOOT - rows * ROW) / 2;
  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, members.length - row * columns);
    const x = W / 2 + ((i % columns) - (inRow - 1) / 2) * cell;
    const y = top + row * ROW;
    const name = m.name || m.username;
    await drawAvatar(ctx, { ...m, name }, x, y + AVATAR / 2, AVATAR);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText(fitText(ctx, name, cell - 24), x, y + AVATAR + 50);
    ctx.fillStyle = ACCENT;
    ctx.font = `700 38px ${SANS}`;
    ctx.fillText(formatMinutes(m.minutes), x, y + AVATAR + 98);
  }

  ctx.fillStyle = MUTED;
  ctx.font = `700 32px ${MONO}`;
  ctx.fillText("studily.ca", W / 2, height - 52);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't build the image"))), "image/png");
  });
}
