import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Play, RotateCcw } from "lucide-react";
import Lightbox from "../../../components/Lightbox";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { isGone, useFeedMedia } from "./useFeed";
import type { FeedMediaKind, FeedPost } from "./types";

export type MediaView = "clip" | "photo";

const NARROWEST = 4 / 5;
const WIDEST = 16 / 9;

function frameRatio(post: FeedPost): number {
  if (!post.width || !post.height) return 1;
  return Math.min(WIDEST, Math.max(NARROWEST, post.width / post.height));
}

export default function PostMedia({
  post,
  view,
  playing,
  onPlay,
}: {
  post: FeedPost;
  view: MediaView;
  playing: boolean;
  onPlay: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const kind: FeedMediaKind | null = view === "photo" ? "photo" : post.hasPoster ? "poster" : null;
  const still = useFeedMedia(post.id, kind);
  const url = useObjectUrl(still.data);
  const who = post.user.name || post.user.username;

  return (
    <div
      className="relative aspect-(--frame) w-full overflow-hidden bg-black sm:aspect-square"
      style={{ "--frame": frameRatio(post) } as CSSProperties}
      aria-busy={kind !== null && still.isPending}
    >
      {url ? (
        <>
          <img
            src={url}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-2xl"
          />
          <img
            src={url}
            alt={view === "photo" ? `Photo from ${who}'s study session` : `${who}'s study timelapse`}
            className="absolute inset-0 h-full w-full object-contain"
          />
        </>
      ) : still.isError ? (
        <MediaProblem gone={isGone(still.error)} onRetry={() => void still.refetch()} />
      ) : (
        kind !== null && <span className="skeleton absolute inset-0 block rounded-none" />
      )}

      {view === "photo" && url && (
        <button
          type="button"
          onClick={() => setZoomed(true)}
          aria-label="View photo full screen"
          className="absolute inset-0"
        />
      )}
      {zoomed && url && (
        <Lightbox url={url} alt={`Photo from ${who}'s study session`} onClose={() => setZoomed(false)} />
      )}

      {view === "clip" && !playing && !still.isError && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Play ${who}'s study timelapse`}
          className="group absolute inset-0 grid place-items-center"
        >
          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 text-white transition-colors group-hover:bg-black/70">
            <Play size={22} fill="currentColor" strokeWidth={0} className="ml-0.5" aria-hidden />
          </span>
        </button>
      )}
      {view === "clip" && playing && <ClipPlayer postId={post.id} poster={url} label={`${who}'s study timelapse`} />}
    </div>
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
