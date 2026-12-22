import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Share2, Trash2 } from "../../../components/icons";
import Modal, { useModalClose } from "../../../components/Modal";
import { api } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { useConfirm } from "../../../lib/confirm";
import { prefersReducedMotion } from "../../../lib/motion";
import { toast } from "../../../lib/toast";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import FormatPicker, { formatOptions, type LoadStill, type ShareFormat } from "../feed/FormatPicker";
import SaveButton, { MakingStory } from "../feed/SaveButton";
import { shareFile, useSaveFile } from "../feed/saveFile";
import { useStoryVideo } from "../feed/useStoryVideo";
import PhotoCapture from "./PhotoCapture";
import {
  discardRecording,
  getFinishedMedia,
  getRecording,
  isMediaSaved,
  markMediaSaved,
  setFinishedMedia,
  type FinishedMedia,
} from "./recorder";
import type { RecordingMeta } from "./store";
import type { StudySessionDto, StudySessionRecap } from "../../../types";

export interface RecordingFinishProps {
  sessionId: number;
  onDone: () => void;
  actions?: ReactNode;
}

const NO_MEDIA: FinishedMedia = { video: null, poster: null, photo: null, width: 0, height: 0, durationMs: 0 };

export default function RecordingFinish({ sessionId, onDone, actions }: RecordingFinishProps) {
  const confirm = useConfirm();
  const [meta] = useState(() => getRecording(sessionId));

  useEffect(() => {
    if (!meta) onDone();
  }, [meta, onDone]);

  if (!meta) return null;

  async function beforeClose() {
    if (isMediaSaved(sessionId)) return true;
    return confirm({
      title: "Leave without saving?",
      message: "Your recording only exists on this device and will be deleted.",
      confirmLabel: "Delete and leave",
      cancelLabel: "Stay",
      danger: true,
    });
  }

  return (
    <Modal
      title="Your study timelapse"
      size="md"
      variant="sheet"
      beforeClose={beforeClose}
      onClose={() => {
        void discardRecording(sessionId);
        onDone();
      }}
    >
      <FinishBody meta={meta} actions={actions} beforeClose={beforeClose} />
    </Modal>
  );
}

function lengthLabel(meta: RecordingMeta, session: StudySessionDto | undefined): string | null {
  if (session && session.creditedMinutes > 0) return `Studied ${formatMinutes(session.creditedMinutes)}`;
  const onServer = session?.endedAt ? Date.parse(session.endedAt) - Date.parse(session.startedAt) : NaN;
  const elapsed = onServer > 0 ? onServer : meta.updatedAt - meta.createdAt;
  return elapsed > 0 ? `Session ${formatMinutes(Math.max(1, elapsed / 60_000))}` : null;
}

function startLabel(iso: string | undefined): string | null {
  const start = new Date(iso ?? NaN);
  if (Number.isNaN(start.getTime())) return null;
  return start.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Everything this window caches (preview stills, the story video) lives under this key and goes when it closes.
const recordingKey = (sessionId: number) => ["recording", sessionId] as const;

function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

function FinishBody({
  meta,
  actions,
  beforeClose,
}: {
  meta: RecordingMeta;
  actions?: ReactNode;
  beforeClose: () => Promise<boolean>;
}) {
  const { sessionId } = meta;
  const qc = useQueryClient();
  const { user } = useAuth();
  const close = useModalClose();
  const [media, setMedia] = useState<FinishedMedia | null>(() => getFinishedMedia(sessionId));
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [format, setFormat] = useState<ShareFormat | null>(null);
  // Bumped when the photo changes, so the previews don't show the old one.
  const [photoVersion, setPhotoVersion] = useState(0);
  const person = useRef({ name: user?.name || user?.username || "", avatarUrl: user?.avatarUrl ?? null });

  useEffect(() => {
    if (getFinishedMedia(sessionId)?.video) return;
    const control = new AbortController();
    setFailed(false);
    setProgress(0);

    async function render() {
      const recap = await qc
        .fetchQuery({
          queryKey: ["study-session", "recap", sessionId],
          queryFn: () => api.get<StudySessionRecap>(`/study-sessions/${sessionId}/recap`),
          staleTime: Infinity,
          retry: 1,
        })
        .catch(() => null);
      const session = recap?.session;
      const { renderClip } = await import("./clip");
      const clip = await renderClip(
        meta,
        {
          ...person.current,
          length: lengthLabel(meta, session),
          started: startLabel(session?.startedAt) ?? startLabel(meta.startedAt),
        },
        (fraction) => {
          if (!control.signal.aborted) setProgress(fraction);
        },
        control.signal,
      );
      if (control.signal.aborted) return;
      const next = { ...clip, photo: getFinishedMedia(sessionId)?.photo ?? null };
      setFinishedMedia(sessionId, next);
      setMedia(next);
    }

    render().catch(() => {
      if (!control.signal.aborted) setFailed(true);
    });
    return () => control.abort();
  }, [attempt, meta, qc, sessionId]);

  function setPhoto(photo: Blob | null) {
    const next = { ...(getFinishedMedia(sessionId) ?? NO_MEDIA), photo };
    setFinishedMedia(sessionId, next);
    setMedia(next);
    setPhotoVersion((n) => n + 1);
    saver.setReady(null);
  }

  const video = media?.video ?? null;
  const photo = media?.photo ?? null;
  const videoUrl = useObjectUrl(video);
  const posterUrl = useObjectUrl(media?.poster ?? null);
  const photoUrl = useObjectUrl(photo);

  const files = useMemo(
    () => [
      ...(video ? [shareFile(video, "video", meta.startedAt)] : []),
      ...(photo ? [shareFile(photo, "photo", meta.startedAt)] : []),
    ],
    [video, photo, meta],
  );
  const canShare =
    files.length > 0 && typeof navigator.share === "function" && navigator.canShare?.({ files }) === true;

  const formats = formatOptions({
    video: video !== null,
    photo: photo !== null,
    upright: !!media && media.height > media.width,
  });
  const chosen = formats.find((option) => option.value === format) ?? formats[0];

  const loadStill: LoadStill = async (kind) => {
    if (kind === "photo" && photo) return photo;
    if (media?.poster) return media.poster;
    if (!video) throw new Error("No clip yet");
    return (await import("./story")).clipStill(video);
  };

  const { story, make } = useStoryVideo(async () => {
    if (!video) throw new Error("No clip yet");
    return video;
  }, [...recordingKey(sessionId), "story"]);

  // Drops the story video and previews (several MB) when the window closes or the recording is discarded.
  // Removal waits a tick: the preview observers in child components unsubscribe after this cleanup,
  // and removing first would let them re-arm a 5-minute gc timer that keeps the blobs alive.
  useEffect(
    () => () => {
      void qc.cancelQueries({ queryKey: recordingKey(sessionId) });
      setTimeout(() => qc.removeQueries({ queryKey: recordingKey(sessionId) }), 0);
    },
    [qc, sessionId],
  );

  async function chosenFile(): Promise<File | null> {
    if (!chosen) return null;
    const blob = chosen.value === "story" ? await make() : chosen.value === "video" ? video : photo;
    return blob && shareFile(blob, chosen.value, meta.startedAt);
  }

  const saver = useSaveFile({
    chosenFile,
    format: chosen?.value ?? "video",
    onSaved: () => markMediaSaved(sessionId),
  });
  const busy = saver.saving || sharing;

  async function share() {
    setSharing(true);
    try {
      await navigator.share({ files });
      markMediaSaved(sessionId);
    } catch (error) {
      const cancelled = error instanceof DOMException && error.name === "AbortError";
      if (!cancelled) toast.error("Sharing didn't work. Try downloading instead.");
    } finally {
      setSharing(false);
    }
  }

  async function leave() {
    if (await beforeClose()) close();
  }

  const percent = Math.round(progress * 100);
  const settled = video !== null || failed;

  return (
    <>
      {video && videoUrl ? (
        <video
          src={videoUrl}
          poster={posterUrl ?? undefined}
          controls
          playsInline
          muted
          loop
          autoPlay={!prefersReducedMotion()}
          preload="auto"
          aria-label="Your study timelapse"
          className="max-h-[46vh] w-full rounded-xl bg-black object-contain"
        />
      ) : failed ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl bg-surface-hi px-5 py-8 text-center">
          <p className="max-w-xs text-[13px] leading-relaxed text-fg-2">
            We couldn't make your clip. Keep this page open and in front, then try again.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="btn btn-ghost"
            style={{ minHeight: 44 }}
          >
            <RotateCcw size={14} aria-hidden />
            Try again
          </button>
        </div>
      ) : (
        <div className="rounded-xl bg-surface-hi px-5 py-9">
          <div className="mb-3 flex items-baseline justify-between text-[13px]">
            <span className="font-medium text-fg">Making your clip</span>
            <span className="tabular-nums text-fg-2">{percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Making your clip"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-surface"
            style={{ boxShadow: "var(--control-inset)" }}
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-3 text-[12px] text-fg-3">
            This happens on your device. Keep this page open until it's done.
          </p>
        </div>
      )}

      {settled && (
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-fg">
            Photo <span className="font-normal text-fg-3">(optional)</span>
          </h3>
          {photo && photoUrl ? (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <img src={photoUrl} alt="From this study session" className="max-h-[34vh] w-full object-contain" />
              <button
                type="button"
                onClick={() => setPhoto(null)}
                aria-label="Remove photo"
                className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center text-white"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-black/60">
                  <Trash2 size={15} aria-hidden />
                </span>
              </button>
            </div>
          ) : (
            <PhotoCapture onPhoto={setPhoto} />
          )}
        </section>
      )}

      {chosen && (
        <div className="space-y-2">
          {actions}
          <section className="space-y-2">
            <h3 className="text-[13px] font-semibold text-fg">
              {formats.length > 1 ? "Choose what to download" : chosen.label}
            </h3>
            <FormatPicker
              stillKey={[...recordingKey(sessionId), "still", photoVersion]}
              options={formats}
              value={chosen.value}
              onChange={(next) => {
                setFormat(next);
                saver.setReady(null);
              }}
              loadStill={loadStill}
              disabled={busy}
            />
          </section>
          {story.status === "making" && <MakingStory fraction={story.fraction} />}
          <SaveButton saver={saver} format={chosen.value} label={chosen.label} disabled={busy} primary={!actions} />
          {canShare && (
            <button
              type="button"
              onClick={() => void share()}
              disabled={busy}
              className="btn btn-ghost w-full"
              style={{ minHeight: 44 }}
            >
              <Share2 size={15} aria-hidden />
              Share
            </button>
          )}
        </div>
      )}

      <button type="button" onClick={() => void leave()} className="btn btn-ghost w-full" style={{ minHeight: 44 }}>
        Done
      </button>
    </>
  );
}
