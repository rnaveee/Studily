import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type Ref } from "react";
import { ChevronLeft, ChevronRight, Play, RotateCcw } from "lucide-react";
import Lightbox from "../../../components/Lightbox";
import { prefersReducedMotion } from "../../../lib/motion";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { isGone, useFeedMedia } from "./useFeed";
import type { FeedPost } from "./types";

export type Slide = "photo" | "clip";

const NARROWEST = 4 / 5;
const WIDEST = 16 / 9;

export function slidesOf(post: FeedPost): Slide[] {
  return [...(post.hasPhoto ? (["photo"] as const) : []), ...(post.hasVideo ? (["clip"] as const) : [])];
}

function frameRatio(post: FeedPost): number {
  if (!post.width || !post.height) return 1;
  return Math.min(WIDEST, Math.max(NARROWEST, post.width / post.height));
}

export default function PostMedia({
  post,
  index,
  onIndex,
  playing,
  onPlay,
  onStop,
}: {
  post: FeedPost;
  index: number;
  onIndex: (index: number) => void;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLButtonElement>(null);
  const keepFocus = useRef(false);
  const slides = slidesOf(post);
  const [warm, setWarm] = useState(slides.length === 1);
  const who = post.user.name || post.user.username;

  useEffect(() => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    arrow.current?.focus({ preventScroll: true });
  }, [index]);

  function settle() {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    const next = Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
    if (next === index) return;
    onIndex(next);
    if (slides[next] !== "clip") onStop();
    else if (!prefersReducedMotion()) onPlay();
  }

  function go(next: number, fromKeyboard: boolean) {
    const el = track.current;
    if (!el) return;
    keepFocus.current = fromKeyboard;
    setWarm(true);
    el.scrollTo({ left: next * el.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  return (
    <div
      className="relative aspect-(--frame) w-full overflow-hidden bg-black sm:aspect-square"
      style={{ "--frame": frameRatio(post) } as CSSProperties}
      onPointerEnter={() => setWarm(true)}
      onFocus={() => setWarm(true)}
      role={slides.length > 1 ? "group" : undefined}
      aria-roledescription={slides.length > 1 ? "slideshow" : undefined}
      aria-label={slides.length > 1 ? `Photo and timelapse from ${who}` : undefined}
    >
      <div
        ref={track}
        onScroll={settle}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div key={slide} inert={i !== index} className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden">
            {slide === "photo" ? (
              <PhotoSlide postId={post.id} who={who} />
            ) : (
              <ClipSlide post={post} who={who} warm={warm} playing={playing && i === index} onPlay={onPlay} />
            )}
          </div>
        ))}
      </div>

      {index > 0 && <Arrow side="left" label="Show photo" ref={arrow} onClick={(e) => go(index - 1, e.detail === 0)} />}
      {index < slides.length - 1 && <Arrow side="right" label="Show timelapse" ref={arrow} onClick={(e) => go(index + 1, e.detail === 0)} />}
    </div>
  );
}

function Arrow({
  side,
  label,
  onClick,
  ref,
}: {
  side: "left" | "right";
  label: string;
  onClick: (event: MouseEvent) => void;
  ref: Ref<HTMLButtonElement>;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`group absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center ${
        side === "left" ? "left-0.5" : "right-0.5"
      }`}
    >
      <span className="grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white transition-colors group-hover:bg-black/75">
        <Icon size={18} aria-hidden />
      </span>
    </button>
  );
}

function Still({ url, alt }: { url: string; alt: string }) {
  return (
    <>
      <img
        src={url}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-2xl"
      />
      <img src={url} alt={alt} className="absolute inset-0 h-full w-full object-contain" />
    </>
  );
}

function PhotoSlide({ postId, who }: { postId: number; who: string }) {
  const [zoomed, setZoomed] = useState(false);
  const photo = useFeedMedia(postId, "photo");
  const url = useObjectUrl(photo.data);
  const alt = `Photo from ${who}'s study session`;

  if (photo.isError) return <MediaProblem gone={isGone(photo.error)} onRetry={() => void photo.refetch()} />;
  if (!url) return <span className="skeleton absolute inset-0 block rounded-none" aria-busy="true" />;
  return (
    <>
      <Still url={url} alt={alt} />
      <button
        type="button"
        onClick={() => setZoomed(true)}
        aria-label="View photo full screen"
        className="absolute inset-0"
      />
      {zoomed && <Lightbox url={url} alt={alt} onClose={() => setZoomed(false)} />}
    </>
  );
}

function ClipSlide({
  post,
  who,
  warm,
  playing,
  onPlay,
}: {
  post: FeedPost;
  who: string;
  warm: boolean;
  playing: boolean;
  onPlay: () => void;
}) {
  const poster = useFeedMedia(post.id, post.hasPoster && warm ? "poster" : null);
  const url = useObjectUrl(poster.data);
  const label = `${who}'s study timelapse`;

  if (poster.isError) return <MediaProblem gone={isGone(poster.error)} onRetry={() => void poster.refetch()} />;
  return (
    <>
      {url ? (
        <Still url={url} alt={label} />
      ) : (
        post.hasPoster && <span className="skeleton absolute inset-0 block rounded-none" aria-busy="true" />
      )}
      {playing ? (
        <ClipPlayer postId={post.id} poster={url} label={label} />
      ) : (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Play ${label}`}
          className="group absolute inset-0 grid place-items-center"
        >
          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 text-white transition-colors group-hover:bg-black/70">
            <Play size={22} fill="currentColor" strokeWidth={0} className="ml-0.5" aria-hidden />
          </span>
        </button>
      )}
    </>
  );
}

function ClipPlayer({ postId, poster, label }: { postId: number; poster: string | null; label: string }) {
  const clip = useFeedMedia(postId, "video");
  const url = useObjectUrl(clip.data);
  const video = useRef<HTMLVideoElement>(null);
  const [unplayable, setUnplayable] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el || !url) return;
    el.defaultMuted = true;
    el.muted = true;
    el.play().catch(() => {});
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) el.pause();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [url]);

  if (clip.isError) return <MediaProblem gone={isGone(clip.error)} onRetry={() => void clip.refetch()} />;
  if (unplayable) return <MediaProblem text="This browser can't play this clip." />;
  if (!url) {
    return (
      <div role="status" className="absolute inset-0 grid place-items-center bg-black/30">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        <span className="sr-only">Loading clip</span>
      </div>
    );
  }
  return (
    <video
      ref={video}
      src={url}
      poster={poster ?? undefined}
      controls
      muted
      loop
      playsInline
      preload="auto"
      aria-label={label}
      onError={() => setUnplayable(true)}
      className="absolute inset-0 h-full w-full object-contain"
    />
  );
}

function MediaProblem({ gone = false, text, onRetry }: { gone?: boolean; text?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black/70 px-6 text-center">
      <p className="text-[13px] text-white">{text ?? (gone ? "This post isn't available anymore." : "Couldn't load this.")}</p>
      {!gone && onRetry && (
        <button type="button" onClick={onRetry} className="btn btn-ghost" style={{ minHeight: 44 }}>
          <RotateCcw size={14} aria-hidden />
          Try again
        </button>
      )}
    </div>
  );
}
