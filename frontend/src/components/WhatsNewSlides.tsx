import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useModalClose } from "./Modal";

export interface WhatsNewSlide {
  eyebrow: string;
  title: string;
  body: string;
  visual: ReactNode;
}

export interface WhatsNewAction {
  label: string;
  to: string;
}

export default function WhatsNewSlides({ slides, actions }: { slides: WhatsNewSlide[]; actions: WhatsNewAction[] }) {
  const close = useModalClose();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const last = slides.length - 1;

  function go(step: number) {
    setIndex((i) => Math.max(0, Math.min(last, i + step)));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (step !== 0) setIndex((i) => Math.max(0, Math.min(last, i + step)));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  return (
    <div
      className="relative"
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
      }}
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="absolute right-1 top-1 z-10 grid h-11 w-11 place-items-center rounded-lg text-fg-3 transition-colors hover:bg-surface-hi hover:text-fg"
      >
        <X size={16} aria-hidden />
      </button>

      <div className="grid" aria-live="polite">
        {slides.map((slide, i) => (
          <div
            key={slide.eyebrow}
            inert={i !== index}
            className={i === index ? "animate-fade" : "invisible"}
            style={{ gridArea: "1 / 1" }}
          >
            <div
              aria-hidden
              className="flex h-56 items-center justify-center overflow-hidden rounded-t-2xl px-6 pb-3 pt-10"
              style={{
                background:
                  "radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%)",
              }}
            >
              {slide.visual}
            </div>
            <div className="px-6 pt-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">{slide.eyebrow}</p>
              <h2 className="mt-1 text-lg font-semibold text-fg">{slide.title}</h2>
              <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-fg-2">{slide.body}</p>
              {i === last && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {actions.map((action, n) => (
                    <button
                      key={action.to}
                      type="button"
                      onClick={() => {
                        navigate(action.to);
                        close();
                      }}
                      className={`btn ${n === 0 ? "btn-primary" : "btn-ghost"}`}
                      style={{ minHeight: 44 }}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between px-3 pb-3 pt-3">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0}
          aria-label="Previous"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-fg-2 transition-colors hover:bg-surface-hi hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <div className="flex items-center">
          {slides.map((slide, i) => (
            <button
              key={slide.eyebrow}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to ${slide.eyebrow}`}
              aria-current={i === index}
              className="grid h-11 w-9 place-items-center"
            >
              <span
                className="h-2 rounded-full transition-all duration-200"
                style={{
                  width: i === index ? 20 : 8,
                  background: i === index ? "var(--accent)" : "color-mix(in srgb, var(--fg-3) 40%, transparent)",
                }}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={index === last}
          aria-label="Next"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-fg-2 transition-colors hover:bg-surface-hi hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
