import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Send } from "../../../components/icons";
import { api, ApiError } from "../../../lib/api";
import SegmentedToggle from "../../../components/SegmentedToggle";
import { useAuth } from "../../../lib/auth";
import { applyDelta } from "../../../lib/progressDelta";
import { getFinishedMedia, markMediaSaved, type FinishedMedia } from "../recording/recorder";
import PostedReward from "./PostedReward";
import { feedKeys } from "./useFeed";
import { VISIBILITY_HINT, VISIBILITY_OPTIONS } from "./visibility";
import type { CreatedPost, FeedVisibility } from "./types";
import type { PostReward, StudySessionRecap } from "../../../types";

const MAX_CLIP_BYTES = 25 * 1024 * 1024;

type Step =
  | { name: "ready"; problem?: string }
  | { name: "sending"; fraction: number }
  | { name: "posted"; before: boolean; reward: PostReward | null };

function postForm(sessionId: number, visibility: FeedVisibility, { video, poster, photo }: FinishedMedia): FormData {
  const form = new FormData();
  form.append("sessionId", String(sessionId));
  form.append("visibility", visibility);
  if (video) form.append("video", video, "clip");
  if (video && poster) form.append("poster", poster, "poster.jpg");
  if (photo) form.append("photo", photo, "photo.jpg");
  return form;
}

export default function PostToFeed({ sessionId }: { sessionId: number }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [step, setStep] = useState<Step>({ name: "ready" });
  const [visibility, setVisibility] = useState<FeedVisibility>("FRIENDS");
  const sending = useRef<AbortController | null>(null);
  const recap = useQuery({
    queryKey: ["study-session", "recap", sessionId],
    queryFn: () => api.get<StudySessionRecap>(`/study-sessions/${sessionId}/recap`),
    staleTime: Infinity,
    retry: 1,
  });

  useEffect(() => () => sending.current?.abort(), []);

  async function post() {
    const media = getFinishedMedia(sessionId);
    if (!media || (!media.video && !media.photo)) return;
    if (media.video && media.video.size > MAX_CLIP_BYTES) {
      setStep({ name: "ready", problem: "This clip is too large to post. You can still download it." });
      return;
    }
    const control = new AbortController();
    sending.current = control;
    setStep({ name: "sending", fraction: 0 });
    try {
      const created = await api.upload<CreatedPost>("/feed/posts", postForm(sessionId, visibility, media), {
        signal: control.signal,
        onProgress: (fraction) => setStep({ name: "sending", fraction }),
      });
      finish(false, created.reward);
    } catch (error) {
      if (control.signal.aborted) setStep({ name: "ready" });
      else if (error instanceof ApiError && error.status === 409) finish(true, null);
      else setStep({ name: "ready", problem: error instanceof Error ? error.message : "Posting didn't work. Try again." });
    } finally {
      if (sending.current === control) sending.current = null;
    }
  }

  function finish(before: boolean, reward: PostReward | null) {
    markMediaSaved(sessionId);
    setStep({ name: "posted", before, reward });
    applyDelta(reward?.delta, qc, {
      toastXp: false,
      shownFlairs: reward?.delta.newFlairs.map((flair) => flair.code),
      announceBadges: true,
    });
    void qc.invalidateQueries({ queryKey: feedKeys.posts });
  }

  if (user && !user.emailVerified) {
    return <p className="text-[12.5px] text-fg-3">Verify your email to post study sessions.</p>;
  }
  if (recap.data && recap.data.session.creditedMinutes <= 0) {
    return <p className="text-[12.5px] text-fg-3">This session has no counted study time, so it can't be posted.</p>;
  }

  if (step.name === "posted") {
    return (
      <div role="status">
        <p className="flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-fg">
          <CheckCircle size={16} className="shrink-0 text-green" aria-hidden />
          {step.before
            ? "You already posted this session."
            : visibility === "PUBLIC"
              ? "Posted. Everyone on Studily can see it on Social."
              : "Posted. Your friends can see it on Social."}
        </p>
        {step.reward && <PostedReward reward={step.reward} />}
      </div>
    );
  }

  if (step.name === "sending") {
    const percent = Math.round(step.fraction * 100);
    return (
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex justify-between text-[12.5px]">
            <span className="font-medium text-fg">{percent < 100 ? "Posting" : "Finishing up"}</span>
            <span className="tabular-nums text-fg-2">{percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Posting"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-surface-hi"
            style={{ boxShadow: "var(--control-inset)" }}
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => sending.current?.abort()}
          className="btn btn-ghost"
          style={{ minHeight: 44 }}
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div>
      <div role="group" aria-label="Who can see this post" className="mb-2">
        <SegmentedToggle className="w-full" options={VISIBILITY_OPTIONS} value={visibility} onChange={setVisibility} />
      </div>
      <button type="button" onClick={() => void post()} className="btn btn-primary w-full" style={{ minHeight: 44 }}>
        <Send size={15} aria-hidden />
        Post to Social
      </button>
      {step.problem ? (
        <p role="alert" className="mt-1.5 text-[12.5px] text-red">
          {step.problem}
        </p>
      ) : (
        <p className="mt-1.5 text-center text-[12.5px] text-fg-3" aria-live="polite">
          {VISIBILITY_HINT[visibility]}
        </p>
      )}
    </div>
  );
}
