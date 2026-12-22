import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2Off, Share2 } from "../../../components/icons";
import Modal from "../../../components/Modal";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import { api } from "../../../lib/api";
import { toast } from "../../../lib/toast";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import AppLogo, { type AppName } from "./AppLogo";
import FormatPicker, { formatOptions, type LoadStill, type ShareFormat } from "./FormatPicker";
import SaveButton, { MakingStory } from "./SaveButton";
import { shareFile, useSaveFile } from "./saveFile";
import { feedKeys, mediaKeepMs } from "./useFeed";
import { useStoryVideo } from "./useStoryVideo";
import type { FeedMediaKind, FeedPost } from "./types";

const TALL = { minHeight: 44 };
const LOGOS: AppName[] = ["instagram", "x", "tiktok", "whatsapp", "snapchat"];

function isUpright(post: FeedPost): boolean {
  return post.hasPoster && !!post.width && !!post.height && post.height > post.width;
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
  const formats = formatOptions({ video: post.hasVideo, photo: post.hasPhoto, upright: isUpright(post) });
  const [format, setFormat] = useState<ShareFormat>(formats[0].value);
  const [canShareLink, setCanShareLink] = useState(false);
  const [showApps, setShowApps] = useState(false);
  useEffect(() => setCanShareLink(typeof navigator.share === "function"), []);

  function load(kind: FeedMediaKind) {
    return qc.fetchQuery({
      queryKey: feedKeys.media(post.id, kind),
      queryFn: () => api.getBlob(`/feed/posts/${post.id}/${kind}`),
      staleTime: Infinity,
      gcTime: mediaKeepMs(kind),
    });
  }

  const loadStill: LoadStill = async (kind) => {
    if (kind === "photo") return load("photo");
    if (post.hasPoster) return load("poster");
    const [clip, { clipStill }] = await Promise.all([load("video"), import("../recording/story")]);
    return clipStill(clip);
  };

  const { story, make } = useStoryVideo(() => load("video"), feedKeys.story(post.id));
  const chosen = formats.find((option) => option.value === format) ?? formats[0];
  const chosenName = chosen.label.toLowerCase();

  async function chosenFile(): Promise<File | null> {
    const blob = format === "story" ? await make() : await load(format);
    return blob && shareFile(blob, format, post.startedAt);
  }

  const saver = useSaveFile({ chosenFile, format });
  const { sendsFiles, ready, setReady, openSheet, once } = saver;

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

  function shareToApps() {
    if (!sendsFiles) setShowApps((open) => !open);
    else if (ready?.action === "send") void openSheet(ready.file, "send");
    else once(() => sendChosen.mutateAsync());
  }

  const busy = saver.saving || sendChosen.isPending;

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
          stillKey={["feed", "still", post.id]}
          options={formats}
          value={format}
          onChange={(next) => {
            setFormat(next);
            setReady(null);
          }}
          loadStill={loadStill}
          disabled={busy}
        />
      </Part>

      {story.status === "making" && <MakingStory fraction={story.fraction} />}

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
        <SaveButton saver={saver} format={format} label={chosen.label} disabled={busy} />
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
