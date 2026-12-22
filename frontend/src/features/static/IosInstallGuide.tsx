import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Play } from "../../components/icons";
import { useHydrated } from "../../components/ClientOnly";
import { prefersReducedMotion } from "../../lib/motion";
import { IOS_INSTALL_STEPS } from "./iosInstallSteps";

const SWIPE_PX = 40;

// One clip at a time from the iPhone install recording, with Previous/Next,
// dots, swipe and arrow keys. With reduced motion the clips wait for a tap.
export default function IosInstallGuide({
  onDone,
  doneLabel,
  frameHeight = "min(56vh, 460px)",
  className = "",
}: {
  onDone?: () => void;
  doneLabel?: string;
  frameHeight?: string;
  className?: string;
}) {
  const steps = IOS_INSTALL_STEPS;
  const [index, setIndex] = useState(0);
  const [needsTap, setNeedsTap] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const hydrated = useHydrated();
  const reduced = hydrated && prefersReducedMotion();

  const step = steps[index];
  const last = index === steps.length - 1;
  const go = useCallback((i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i))), [steps.length]);

  // iOS only plays inline without a tap when the element is muted before it loads,
  // and React sets `muted` as a property only, so mirror it onto the attribute.
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    el.setAttribute("muted", "");
    el.setAttribute("playsinline", "");
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !hydrated) return;
    if (reduced) {
      v.pause();
      setNeedsTap(true);
      return;
    }
    setNeedsTap(false);
    v.play().catch(() => setNeedsTap(true));
  }, [index, hydrated, reduced]);

  useEffect(() => {
    const next = steps[index + 1];
    if (!next) return;
    const img = new Image();
    img.src = next.poster;
  }, [index, steps]);

  function finish() {
    if (onDone) onDone();
    else go(0);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(index - 1);
    }
  }

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  }

  function onTouchEnd(e: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
    go(dx < 0 ? index + 1 : index - 1);
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="How to add Studily to your iPhone home screen"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={`rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${className}`}
    >
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        Step {index + 1} of {steps.length}: {step.title}
      </p>

      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ touchAction: "pan-y" }}>
        <div
          className="relative mx-auto overflow-hidden rounded-[2rem] border-[5px]"
          style={{
            height: frameHeight,
            aspectRatio: "590 / 1194",
            borderColor: "#111",
            background: "#111",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <video
            ref={attachVideo}
            src={step.video}
            poster={step.poster}
            muted
            playsInline
            loop
            autoPlay={hydrated && !reduced}
            preload="metadata"
            aria-label={`Screen recording: ${step.title}`}
            onPlay={() => setNeedsTap(false)}
            className="block h-full w-full rounded-[1.6rem] object-cover"
          />
          {needsTap && (
            <button
              type="button"
              aria-label={`Play step ${index + 1} clip`}
              onClick={() => void videoRef.current?.play().catch(() => {})}
              className="absolute inset-0 flex items-center justify-center"
              style={{ background: "rgba(0,0,0,0.18)" }}
            >
              <span
                className="flex h-14 w-14 items-center justify-center rounded-full"
                style={{ background: "rgba(255,255,255,0.92)", color: "#111" }}
              >
                <Play size={22} fill="currentColor" className="ml-0.5" />
              </span>
            </button>
          )}
        </div>

        <div className="mt-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-3">
            Step {index + 1} of {steps.length}
          </p>
          <h3 className="mt-1 text-[16px] font-semibold text-fg">{step.title}</h3>
          <p className="mx-auto mt-1 min-h-[2.6em] max-w-xs text-[13px] leading-relaxed text-fg-2">{step.body}</p>
        </div>
      </div>

      <div className="mt-3 flex justify-center gap-0.5">
        {steps.map((s, i) => (
          <button
            key={s.video}
            type="button"
            onClick={() => go(i)}
            aria-label={`Go to step ${i + 1}: ${s.title}`}
            aria-current={i === index ? "step" : undefined}
            className="flex h-6 items-center px-1"
          >
            <span
              className="block h-1.5 rounded-full transition-all"
              style={{ width: i === index ? 20 : 6, background: i <= index ? "var(--accent)" : "color-mix(in srgb, var(--fg-3) 40%, transparent)" }}
            />
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          className="btn btn-ghost min-h-[44px] flex-1 disabled:opacity-40"
        >
          <ArrowLeft size={14} />
          Previous
        </button>
        <button
          type="button"
          onClick={() => (last ? finish() : go(index + 1))}
          className="btn btn-primary min-h-[44px] flex-1"
        >
          {last ? (
            <>
              <Check size={14} />
              {doneLabel ?? (onDone ? "Done" : "Watch again")}
            </>
          ) : (
            <>
              Next
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
