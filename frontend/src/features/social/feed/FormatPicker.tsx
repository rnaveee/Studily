import { useId } from "react";
import { ImageOff } from "../../../components/icons";
import { useQuery } from "@tanstack/react-query";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import type { FeedMediaKind, FeedPost } from "./types";

export type ShareFormat = "story" | "video" | "photo";

export interface FormatOption {
  value: ShareFormat;
  label: string;
  hint: string;
}

const SLIDE = "transition-transform duration-300 ease-out motion-reduce:transition-none";

export default function FormatPicker({
  post,
  options,
  value,
  onChange,
  load,
  disabled,
}: {
  post: FeedPost;
  options: FormatOption[];
  value: ShareFormat;
  onChange: (value: ShareFormat) => void;
  load: (kind: FeedMediaKind) => Promise<Blob>;
  disabled: boolean;
}) {
  const name = useId();
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const several = options.length > 1;

  return (
    <div className={`grid h-60 gap-3 ${several ? "grid-cols-2" : ""}`}>
      <div className="h-60 overflow-hidden rounded-xl bg-surface-hi">
        <div className={`h-full ${SLIDE}`} style={{ transform: `translateY(-${index * 100}%)` }}>
          {options.map((option, i) => (
            <div key={option.value} aria-hidden={i !== index} className="grid h-full place-items-center p-2.5">
              <Preview post={post} option={option} load={load} />
            </div>
          ))}
        </div>
      </div>

      {several && (
        <div
          role="radiogroup"
          aria-label="Format"
          className="relative isolate grid h-60 rounded-xl bg-surface-hi p-1"
          style={{ gridTemplateRows: `repeat(${options.length}, minmax(0, 1fr))`, boxShadow: "var(--control-inset)" }}
        >
          <span
            aria-hidden
            className={`absolute inset-x-1 top-1 rounded-lg border border-accent bg-surface ${SLIDE}`}
            style={{ height: `calc((100% - 8px) / ${options.length})`, transform: `translateY(${index * 100}%)` }}
          />
          {options.map((option) => (
            <label
              key={option.value}
              className={`relative z-10 flex min-w-0 flex-col justify-center rounded-lg px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
                disabled={disabled}
                className="sr-only"
              />
              <span className={`text-[13px] font-semibold ${option.value === value ? "text-accent" : "text-fg"}`}>
                {option.label}
              </span>
              <span className="text-[12px] leading-snug text-fg-2">{option.hint}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Preview({
  post,
  option,
  load,
}: {
  post: FeedPost;
  option: FormatOption;
  load: (kind: FeedMediaKind) => Promise<Blob>;
}) {
  const photo = option.value === "photo";
  const still = useQuery({
    queryKey: ["feed", "still", post.id, photo ? "photo" : "clip"],
    queryFn: async () => {
      if (photo) return load("photo");
      if (post.hasPoster) return load("poster");
      const [clip, { clipStill }] = await Promise.all([load("video"), import("../recording/story")]);
      return clipStill(clip);
    },
    staleTime: Infinity,
    retry: 1,
  });
  const story = useQuery({
    queryKey: ["feed", "still", post.id, "story"],
    queryFn: async () => (await import("../recording/story")).storyStill(still.data!),
    enabled: option.value === "story" && !!still.data,
    staleTime: Infinity,
    retry: false,
  });
  const shown = option.value === "story" ? story : still;
  const url = useObjectUrl(shown.data);

  if (still.isError || shown.isError) {
    return (
      <span className="grid justify-items-center gap-1.5 text-[12px] text-fg-2">
        <ImageOff size={18} aria-hidden />
        No preview
      </span>
    );
  }
  if (!url) return <span className="skeleton block h-full w-full rounded-lg" aria-busy="true" />;
  return <img src={url} alt={`${option.label} preview`} className="max-h-full min-h-0 max-w-full rounded-lg object-contain" />;
}
