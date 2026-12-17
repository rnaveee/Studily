import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, Link2Off, Share2, Smartphone } from "lucide-react";
import Modal from "../../../components/Modal";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import { api } from "../../../lib/api";
import { isTouch } from "../../../lib/isTouch";
import { downloadImage } from "../../../lib/shareImage";
import { toast } from "../../../lib/toast";
import { feedKeys } from "./useFeed";
import { useStoryVideo } from "./useStoryVideo";
import type { FeedMediaKind, FeedPost } from "./types";

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
};
const TALL = { minHeight: 44 };

type Download = "story" | "video" | "photo";

function fileName(post: FeedPost, kind: Download, type: string): string {
  const day = new Date(post.startedAt).toLocaleDateString("en-CA");
  return `studily-${kind}-${day}.${EXTENSIONS[type] ?? (kind === "photo" ? "jpg" : "mp4")}`;
}

function canSendFiles(): boolean {
  if (!isTouch || typeof navigator.share !== "function") return false;
  return navigator.canShare?.({ files: [new File(["0"], "clip.mp4", { type: "video/mp4" })] }) === true;
}

function isUpright(post: FeedPost): boolean {
  return post.hasPoster && !!post.width && !!post.height && post.height > post.width;
}

export default function ShareModal({ post, onClose }: { post: FeedPost; onClose: () => void }) {
  const qc = useQueryClient();
  const link = useQuery({
    queryKey: ["feed", "share", post.id],
    queryFn: () => api.post<{ token: string }>(`/feed/posts/${post.id}/share`),
    gcTime: 0,
    staleTime: Infinity,
  });
  const url = link.data ? `${window.location.origin}/share/${link.data.token}` : "";
  const [canShare, setCanShare] = useState(false);
  const [toInstagram, setToInstagram] = useState(false);
  const [readyToSend, setReadyToSend] = useState<File | null>(null);
  useEffect(() => {
    setCanShare(!!navigator.share);
    setToInstagram(canSendFiles());
  }, []);

  function load(kind: FeedMediaKind) {
    return qc.fetchQuery({
      queryKey: feedKeys.media(post.id, kind),
      queryFn: () => api.getBlob(`/feed/posts/${post.id}/${kind}`),
      staleTime: Infinity,
    });
  }

  const { story, make } = useStoryVideo(() => load("video"));
  const upright = isUpright(post);

  const download = useMutation({
    mutationFn: async (kind: Download) => {
      const blob = kind === "story" ? await make() : await load(kind);
      if (blob) downloadImage(blob, fileName(post, kind, blob.type));
    },
    onError: (_error, kind) =>
      toast.error(kind === "story" ? "Couldn't make the story video. Try the original instead." : "Couldn't download that. Try again."),
  });

  async function send(file: File) {
    if (!navigator.canShare({ files: [file] })) {
      toast.error("Your phone can't send this file to Instagram. Try downloading it.");
      return;
    }
    try {
      await navigator.share({ files: [file] });
      setReadyToSend(null);
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") setReadyToSend(file);
      else if (name !== "AbortError") toast.error("Sharing didn't work. Try downloading instead.");
    }
  }

  const instagram = useMutation({
    mutationFn: async () => {
      const blob = post.hasVideo ? await make() : await load("photo");
      if (blob) await send(new File([blob], fileName(post, post.hasVideo ? "story" : "photo", blob.type), { type: blob.type }));
    },
    onError: () => toast.error("Couldn't get your post ready. Try again."),
  });

  const turnOff = useMutation({
    mutationFn: () => api.del<void>(`/feed/posts/${post.id}/share`),
    onSuccess: () => {
      toast.success("Link turned off");
      onClose();
    },
    onError: () => toast.error("Couldn't turn off the link. Try again."),
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  }

  const busy = download.isPending || instagram.isPending;
  const downloads: { kind: Download; label: string }[] = [
    ...(post.hasVideo && !upright ? [{ kind: "story" as const, label: "Story video" }] : []),
    ...(post.hasVideo ? [{ kind: "video" as const, label: upright ? "Video" : "Original video" }] : []),
    ...(post.hasPhoto ? [{ kind: "photo" as const, label: "Photo" }] : []),
  ];

  return (
    <Modal onClose={onClose} title="Share post" variant="sheet" size="md">
      <Part title="Link">
        {link.isError ? (
          <QueryError onRetry={() => void link.refetch()} />
        ) : !link.data ? (
          <div className="flex justify-center py-3">
            <Spinner label="Creating link" />
          </div>
        ) : (
          <>
            <input
              readOnly
              value={url}
              aria-label="Post link"
              onFocus={(e) => e.target.select()}
              className="input w-full"
              style={TALL}
            />
            <div className="flex gap-2">
              <button type="button" onClick={() => void copy()} className="btn btn-primary flex-1" style={TALL}>
                <Copy size={15} aria-hidden />
                Copy link
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={() => void navigator.share({ url }).catch(() => {})}
                  className="btn btn-ghost flex-1"
                  style={TALL}
                >
                  <Share2 size={15} aria-hidden />
                  Share link
                </button>
              )}
            </div>
          </>
        )}
        <p className="text-[12px] leading-relaxed text-fg-3">
          Anyone with this link can see this post without a Studily account. Likes and comments stay private.
        </p>
      </Part>

      <Part title="Instagram story">
        {toInstagram ? (
          <>
            <button
              type="button"
              onClick={() => (readyToSend ? void send(readyToSend) : instagram.mutate())}
              disabled={busy}
              className="btn btn-primary w-full"
              style={TALL}
            >
              <Smartphone size={15} aria-hidden />
              {readyToSend ? "Ready. Tap to open Instagram" : "Share to Instagram story"}
            </button>
            <p className="text-[12px] leading-relaxed text-fg-3">Pick Instagram in the list that opens, then Story.</p>
          </>
        ) : (
          <p className="text-[12px] leading-relaxed text-fg-3">
            Instagram stories can only be posted from a phone. Open this post on your phone, or download
            {post.hasVideo ? " the video " : " the photo "}
            and send it there.
          </p>
        )}
      </Part>

      {story.status === "making" && <Making fraction={story.fraction} />}

      <Part title="Download">
        <div className="flex flex-wrap gap-2">
          {downloads.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => download.mutate(kind)}
              disabled={busy}
              className="btn btn-soft min-w-[calc(50%-4px)] flex-1"
              style={TALL}
            >
              <Download size={15} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </Part>

      {link.data && (
        <button
          type="button"
          onClick={() => turnOff.mutate()}
          disabled={turnOff.isPending}
          className="btn btn-ghost w-full"
          style={TALL}
        >
          <Link2Off size={15} aria-hidden />
          Turn off link
        </button>
      )}
    </Modal>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-[13px] font-semibold text-fg">{title}</h3>
      {children}
    </section>
  );
}

function Making({ fraction }: { fraction: number }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="rounded-xl bg-surface-hi px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between text-[13px]">
        <span className="font-medium text-fg">Making your story video</span>
        <span className="tabular-nums text-fg-2">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Making your story video"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-surface"
        style={{ boxShadow: "var(--control-inset)" }}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-[12px] text-fg-3">Keep this page open until it's done.</p>
    </div>
  );
}
