import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, Link2Off, Share2 } from "lucide-react";
import Modal from "../../../components/Modal";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import { api } from "../../../lib/api";
import { isTouch } from "../../../lib/isTouch";
import { isIos } from "../../../lib/pwa";
import { downloadImage } from "../../../lib/shareImage";
import { toast } from "../../../lib/toast";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import AppLogo, { type AppName } from "./AppLogo";
import FormatPicker, { type FormatOption, type ShareFormat } from "./FormatPicker";
import { feedKeys, mediaKeepMs } from "./useFeed";
import { useStoryVideo } from "./useStoryVideo";
import type { FeedMediaKind, FeedPost } from "./types";

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
};
const TALL = { minHeight: 44 };
const IOS_PHOTOS_TYPES = ["video/mp4", "image/jpeg", "image/png"];
const LOGOS: AppName[] = ["instagram", "x", "tiktok", "whatsapp", "snapchat"];

type SheetAction = "send" | "save";

// One File per cached blob, shared by Download, Share and Save. Weak, so it goes when the blob leaves the cache.
const files = new WeakMap<Blob, File>();

function fileName(post: FeedPost, format: ShareFormat, type: string): string {
  const day = new Date(post.startedAt).toLocaleDateString("en-CA");
  return `studily-${format}-${day}.${EXTENSIONS[type] ?? (format === "photo" ? "jpg" : "mp4")}`;
}

function canSendFiles(): boolean {
  if (typeof navigator.share !== "function") return false;
  return navigator.canShare?.({ files: [new File(["0"], "clip.mp4", { type: "video/mp4" })] }) === true;
}

function isUpright(post: FeedPost): boolean {
  return post.hasPoster && !!post.width && !!post.height && post.height > post.width;
}

function formatsOf(post: FeedPost): FormatOption[] {
  const upright = isUpright(post);
  return [
    ...(post.hasVideo && !upright ? [{ value: "story" as const, label: "Story video", hint: "Vertical, fits stories" }] : []),
    ...(post.hasVideo
      ? [{ value: "video" as const, label: upright ? "Video" : "Original video", hint: "As you recorded it" }]
      : []),
    ...(post.hasPhoto ? [{ value: "photo" as const, label: "Photo", hint: "From this session" }] : []),
  ];
}

function webLinks(post: FeedPost, url: string): { app: AppName; label: string; href: string }[] {
  const text = `I studied for ${formatMinutes(post.studiedMinutes)} on Studily`;
  const link = encodeURIComponent(url);
  return [
    { app: "x", label: "X", href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${link}` },
    { app: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { app: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
  ];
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
  const formats = formatsOf(post);
  const [format, setFormat] = useState<ShareFormat>(formats[0].value);
  const [canShareLink, setCanShareLink] = useState(false);
  const [sendsFiles, setSendsFiles] = useState(false);
  const [showApps, setShowApps] = useState(false);
  const [savesFromSheet, setSavesFromSheet] = useState(false);
  const [ready, setReady] = useState<{ file: File; action: SheetAction } | null>(null);
  useEffect(() => {
    const files = canSendFiles();
    setCanShareLink(typeof navigator.share === "function");
    setSendsFiles(files);
    setSavesFromSheet(files && isIos());
  }, []);

  function load(kind: FeedMediaKind) {
    return qc.fetchQuery({
      queryKey: feedKeys.media(post.id, kind),
      queryFn: () => api.getBlob(`/feed/posts/${post.id}/${kind}`),
      staleTime: Infinity,
      gcTime: mediaKeepMs(kind),
    });
  }

  const { story, make } = useStoryVideo(() => load("video"), feedKeys.story(post.id));
  const chosen = formats.find((option) => option.value === format) ?? formats[0];
  const chosenName = chosen.label.toLowerCase();

  async function chosenFile(): Promise<File | null> {
    const blob = format === "story" ? await make() : await load(format);
    if (!blob) return null;
    const name = fileName(post, format, blob.type);
    let file = files.get(blob);
    if (file?.name !== name) {
      file = new File([blob], name, { type: blob.type });
      files.set(blob, file);
    }
    return file;
  }

  const download = useMutation({
    mutationFn: async () => {
      const file = await chosenFile();
      if (!file) return;
      if (savesFromSheet && IOS_PHOTOS_TYPES.includes(file.type)) {
        // Not awaited: iOS can leave share() pending after "Save Video", which would keep the buttons disabled.
        void openSheet(file, "save");
        return;
      }
      downloadImage(file, file.name);
      toast.success(isTouch && !isIos() ? "Downloaded. Find it in your gallery under Downloads." : "Saved to your downloads");
    },
    onError: () =>
      toast.error(format === "story" ? "Couldn't make the story video. Try the original instead." : "Couldn't download that. Try again."),
  });

  async function openSheet(file: File, action: SheetAction) {
    if (!navigator.canShare({ files: [file] })) {
      toast.error("This device can't send that file to other apps. Try downloading it.");
      return;
    }
    try {
      await navigator.share({ files: [file] });
      setReady(null);
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") setReady({ file, action });
      else if (name !== "AbortError") toast.error("Sharing didn't work. Try downloading instead.");
    }
  }

  const sendChosen = useMutation({
    mutationFn: async () => {
      const file = await chosenFile();
      if (file) await openSheet(file, "send");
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

  // Set on the tap itself, before React re-renders the buttons as disabled, so a double tap can't start two jobs.
  const starting = useRef(false);
  function once(run: () => Promise<unknown>) {
    if (starting.current) return;
    starting.current = true;
    void run()
      .catch(() => {})
      .finally(() => (starting.current = false));
  }

  function shareToApps() {
    if (!sendsFiles) setShowApps((open) => !open);
    else if (ready?.action === "send") void openSheet(ready.file, "send");
    else once(() => sendChosen.mutateAsync());
  }

  function save() {
    if (ready?.action === "save") void openSheet(ready.file, "save");
    else once(() => download.mutateAsync());
  }

  const busy = download.isPending || sendChosen.isPending;

  return (
    <Modal onClose={onClose} title="Share post" variant="sheet" size="md" solid>
      <Part title="Link">
        {link.isError ? (
          <QueryError onRetry={() => void link.refetch()} />
        ) : !link.data ? (
          <div className="flex justify-center py-3">
            <Spinner label="Creating link" />
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              readOnly
              value={url}
              aria-label="Post link"
              onFocus={(e) => e.target.select()}
              className="input min-w-0 flex-1"
              style={TALL}
            />
            <button type="button" onClick={() => void copy()} className="btn btn-primary shrink-0" style={TALL}>
              <Copy size={15} aria-hidden />
              Copy link
            </button>
            {canShareLink && (
              <button
                type="button"
                onClick={() => void navigator.share({ url }).catch(() => {})}
                aria-label="Share link"
                title="Share link"
                className="btn btn-ghost w-11 shrink-0 px-0"
                style={TALL}
              >
                <Share2 size={15} aria-hidden />
              </button>
            )}
          </div>
        )}
        <p className="text-[12px] leading-relaxed text-fg-2">
          Anyone with this link can see this post without a Studily account. Likes and comments stay private.
        </p>
      </Part>

      <Part title={formats.length > 1 ? "Choose what to share" : chosen.label}>
        <FormatPicker
          post={post}
          options={formats}
          value={format}
          onChange={(next) => {
            setFormat(next);
            setReady(null);
          }}
          load={load}
          disabled={busy}
        />
      </Part>

      {story.status === "making" && <Making fraction={story.fraction} />}

      <div className="space-y-2">
        <button
          type="button"
          onClick={shareToApps}
          disabled={busy}
          aria-expanded={sendsFiles ? undefined : showApps}
          className="btn btn-primary w-full"
          style={TALL}
        >
          {ready?.action === "send" ? (
            <>
              <Share2 size={15} aria-hidden />
              Ready. Tap to pick an app
            </>
          ) : (
            <>
              Share on other apps
              <span className="ml-1 flex items-center gap-2">
                {LOGOS.map((app) => (
                  <AppLogo key={app} app={app} />
                ))}
              </span>
            </>
          )}
        </button>
        {showApps && !sendsFiles && (
          <div className="space-y-2 rounded-xl border border-line p-3">
            {url && (
              <div className="flex gap-2">
                {webLinks(post, url).map(({ app, label, href }) => (
                  <a
                    key={app}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost min-w-0 flex-1 px-2"
                    style={TALL}
                  >
                    <AppLogo app={app} size={15} />
                    {label}
                  </a>
                ))}
              </div>
            )}
            <p className="text-[12px] leading-relaxed text-fg-2">
              These share your link. This browser can't send files to apps, so for Instagram, TikTok and Snapchat,
              download the {chosenName} and upload it there.
            </p>
          </div>
        )}
        <button type="button" onClick={save} disabled={busy} className="btn btn-ghost w-full" style={TALL}>
          <Download size={15} aria-hidden />
          {ready?.action === "save"
            ? "Ready. Tap to save or copy"
            : `${savesFromSheet ? "Save or copy" : "Download"} ${chosenName}`}
        </button>
        {savesFromSheet && (
          <p className="text-[12px] leading-relaxed text-fg-2">
            In the menu that opens, {format === "photo" ? "Save Image" : "Save Video"} puts it in your camera roll and
            Copy puts it on your clipboard.
          </p>
        )}
      </div>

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
      <p className="mt-2 text-[12px] text-fg-2">Keep this page open until it's done.</p>
    </div>
  );
}
