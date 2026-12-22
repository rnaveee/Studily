import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "../../../components/icons";
import { prefersReducedMotion } from "../../../lib/motion";
import { toast } from "../../../lib/toast";

type Side = "left" | "right";
type Spot = { side: Side; y: number };
type Bounds = { width: number; top: number; bottom: number };
type Drag = {
  pointer: number;
  fromX: number;
  fromY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  speed: number;
  at: number;
  moved: boolean;
};

const WIDTH = 92;
const HEIGHT = 132;
const MARGIN = 10;
const TAB = 28;
const SLOP = 5;
const GLIDE_MS = 120;
const SPOT_KEY = "studily.recording.bubble";
const SEEN_KEY = "studily.recording.bubbleSeen";
const START: Spot = { side: "right", y: 0.3 };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    void 0;
  }
}

function savedSpot(): Spot {
  const [side, y] = (read(SPOT_KEY) ?? "").split(":");
  const fraction = Number(y);
  if ((side !== "left" && side !== "right") || !y || !(fraction >= 0 && fraction <= 1)) return START;
  return { side, y: fraction };
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(Math.max(low, high), value));
}

function measure(fullscreen: boolean): Bounds {
  const width = document.documentElement.clientWidth;
  const main = fullscreen ? null : document.querySelector("main")?.getBoundingClientRect();
  if (main) return { width, top: main.top + MARGIN, bottom: main.bottom - MARGIN };
  const bar = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
  return { width, top: bar + 60, bottom: window.innerHeight - 3 * MARGIN };
}

export default function CameraBubble({
  page,
  fullscreen,
  tucked,
  onTuck,
  live,
  children,
}: {
  page: string;
  fullscreen: boolean;
  tucked: boolean;
  onTuck: (tucked: boolean) => void;
  live: boolean;
  children: ReactNode;
}) {
  const [spot, setSpot] = useState(savedSpot);
  const [bounds, setBounds] = useState(() => measure(fullscreen));
  const [held, setHeld] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const { side } = spot;

  const remeasure = useCallback(() => setBounds(measure(fullscreen)), [fullscreen]);

  useLayoutEffect(() => {
    remeasure();
    window.addEventListener("resize", remeasure);
    const main = document.querySelector("main");
    const observer = main && typeof ResizeObserver === "function" ? new ResizeObserver(remeasure) : null;
    if (main) observer?.observe(main);
    return () => {
      window.removeEventListener("resize", remeasure);
      observer?.disconnect();
    };
  }, [remeasure, page]);

  useEffect(() => {
    if (read(SEEN_KEY)) return;
    write(SEEN_KEY, "1");
    toast.info("Only you can see your camera. Drag it anywhere, or push it off the edge to tuck it away.");
  }, []);

  const range = Math.max(0, bounds.bottom - bounds.top - HEIGHT);
  const restX = tucked
    ? side === "left"
      ? -WIDTH
      : bounds.width
    : side === "left"
      ? MARGIN
      : bounds.width - WIDTH - MARGIN;
  const x = held?.x ?? restX;
  const y = held?.y ?? bounds.top + spot.y * range;

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (drag.current || !e.isPrimary || e.button !== 0) return;
    dragged.current = false;
    drag.current = {
      pointer: e.pointerId,
      fromX: e.clientX,
      fromY: e.clientY,
      startX: x,
      startY: y,
      x,
      y,
      speed: 0,
      at: e.timeStamp,
      moved: false,
    };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.fromX;
    const dy = e.clientY - d.fromY;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < SLOP) return;
      d.moved = true;
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const nextX = clamp(d.startX + dx, -WIDTH, bounds.width);
    const elapsed = Math.max(1, e.timeStamp - d.at);
    d.speed = d.speed * 0.4 + ((nextX - d.x) / elapsed) * 0.6;
    d.at = e.timeStamp;
    d.x = nextX;
    d.y = clamp(d.startY + dy, bounds.top, bounds.bottom - HEIGHT);
    setHeld({ x: d.x, y: d.y });
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    setHeld(null);
    const speed = e.timeStamp - d.at > 80 ? 0 : d.speed;
    const landing = d.x + speed * GLIDE_MS;
    const nextSide: Side = landing + WIDTH / 2 < bounds.width / 2 ? "left" : "right";
    const hidden = (at: number) => (nextSide === "left" ? -at : at + WIDTH - bounds.width) / WIDTH;
    const next = { side: nextSide, y: range === 0 ? 0 : (d.y - bounds.top) / range };
    setSpot(next);
    write(SPOT_KEY, `${next.side}:${next.y.toFixed(3)}`);
    if (tucked) onTuck(nextSide === side && hidden(landing) > 0.75);
    else onTuck(hidden(d.x) > 0.35 || (nextSide === side && hidden(landing) > 0.35));
  }

  const Outward = side === "left" ? ChevronLeft : ChevronRight;
  const Inward = side === "left" ? ChevronRight : ChevronLeft;

  return createPortal(
    <div
      role="group"
      aria-label="Your camera. Only you can see this."
      data-camera-bubble={tucked ? "tucked" : "open"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        dragged.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      className="fixed z-[86] touch-none select-none"
      style={{
        left: 0,
        top: 0,
        width: WIDTH,
        height: HEIGHT,
        transform: `translate3d(${x}px, ${y}px, 0)`,
        transition: held || prefersReducedMotion() ? "none" : "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <div
        inert={tucked}
        className="absolute inset-0 overflow-hidden rounded-2xl bg-black text-white"
        style={{ boxShadow: "0 8px 24px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.16)" }}
      >
        {(!tucked || held) && children}
        <button
          type="button"
          onClick={() => onTuck(true)}
          aria-label="Hide my camera"
          className={`absolute bottom-0 grid h-11 w-11 place-items-center ${side === "left" ? "left-0" : "right-0"}`}
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-black/55">
            <Outward size={16} aria-hidden />
          </span>
        </button>
      </div>

      {tucked && (
        <button
          type="button"
          onClick={() => onTuck(false)}
          aria-label="Show my camera"
          className={`absolute top-1/2 grid h-20 w-11 -translate-y-1/2 items-center ${
            side === "left" ? "left-full justify-start" : "right-full justify-end"
          }`}
        >
          <span
            className={`flex h-16 flex-col items-center justify-center gap-1.5 border border-line bg-surface text-fg-2 ${
              side === "left" ? "rounded-r-xl border-l-0" : "rounded-l-xl border-r-0"
            }`}
            style={{ width: TAB, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}
          >
            {live && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: "var(--red-vivid)" }} />}
            <Inward size={17} aria-hidden />
          </span>
        </button>
      )}
    </div>,
    document.body,
  );
}
