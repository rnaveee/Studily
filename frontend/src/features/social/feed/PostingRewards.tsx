import { useState, type CSSProperties } from "react";
import { Check, Zap } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import { useAuth } from "../../../lib/auth";
import ChestIcon from "../../progress/ChestIcon";
import { CHEST_TIER_LABEL } from "../../progress/badges";
import FlairPreview from "./FlairPreview";
import type { PostDayReward, PostingProgress } from "../../../types";

type Point = [x: number, y: number];

const NODE = 48;

const WIDE: Point[] = [
  [50, 32],
  [150, 56],
  [250, 32],
  [350, 56],
  [450, 32],
  [550, 56],
  [650, 32],
];

const PHONE: Point[] = [
  [50, 32],
  [150, 44],
  [250, 32],
  [350, 44],
  [350, 142],
  [225, 130],
  [100, 142],
];

function describe({ xp, chest, flairCode }: PostDayReward): string {
  if (chest) return `${xp} XP and a ${CHEST_TIER_LABEL[chest].toLowerCase()}`;
  if (flairCode) return `${xp} XP and the On Air flair`;
  return `${xp} XP`;
}

export default function PostingRewards({ posting, next }: { posting: PostingProgress; next: PostDayReward }) {
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <div className="border-t border-line px-3 pb-3 pt-2.5 sm:px-4">
      <div className="mb-2.5 flex items-baseline justify-between gap-3 text-[12.5px] leading-snug">
        <p className="min-w-0 text-fg-2">
          {posting.postedToday ? "Today's post counted. Come back tomorrow for " : "Post today for "}
          <span className="font-semibold text-fg">{describe(next)}</span>.
        </p>
        <span className="shrink-0 tabular-nums text-fg-3">
          {posting.daysPosted} of {posting.rewards.length} days
        </span>
      </div>
      <div className="relative h-[206px] sm:h-[126px]">
        <Road stops={PHONE} width={400} height={206} daysPosted={posting.daysPosted} className="sm:hidden" />
        <Road stops={WIDE} width={700} height={126} daysPosted={posting.daysPosted} className="hidden sm:block" />
        <ol>
          {posting.rewards.map((reward, i) => (
            <Stop
              key={reward.day}
              reward={reward}
              phone={PHONE[i]}
              wide={WIDE[i]}
              done={reward.day <= posting.daysPosted}
              next={reward.day === next.day}
              onPreview={setPreview}
            />
          ))}
        </ol>
      </div>
      {preview && (
        <FlairPreview
          code={preview}
          daysLeft={posting.rewards.length - posting.daysPosted}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function Road({
  stops,
  width,
  height,
  daysPosted,
  className,
}: {
  stops: Point[];
  width: number;
  height: number;
  daysPosted: number;
  className: string;
}) {
  const legs = stops.map(([x, y], i) => {
    const [fromX, fromY] = i === 0 ? [0, y] : stops[i - 1];
    if (fromX === x) return `M${fromX} ${fromY}C${width + 12} ${fromY} ${width + 12} ${y} ${x} ${y}`;
    const middle = (fromX + x) / 2;
    return `M${fromX} ${fromY}C${middle} ${fromY} ${middle} ${y} ${x} ${y}`;
  });
  const line = { fill: "none", vectorEffect: "non-scaling-stroke" } as const;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`absolute inset-0 h-full w-full overflow-visible ${className}`}
    >
      {legs.map((d, i) => (
        <path key={i} d={d} {...line} stroke="color-mix(in srgb, var(--fg-3) 16%, var(--surface))" strokeWidth={14} strokeLinecap="round" />
      ))}
      {legs.map((d, i) =>
        i < daysPosted ? (
          <path key={i} d={d} {...line} stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" />
        ) : (
          <path key={i} d={d} {...line} stroke="var(--fg-3)" strokeWidth={2} strokeDasharray="6 7" opacity={0.7} />
        ),
      )}
    </svg>
  );
}

function Stop({
  reward,
  phone,
  wide,
  done,
  next,
  onPreview,
}: {
  reward: PostDayReward;
  phone: Point;
  wide: Point;
  done: boolean;
  next: boolean;
  onPreview: (flairCode: string) => void;
}) {
  const { user } = useAuth();
  const { flairCode } = reward;
  const place = {
    "--phone-x": `${phone[0] / 4}%`,
    "--phone-y": `${phone[1] - NODE / 2}px`,
    "--wide-x": `${wide[0] / 7}%`,
    "--wide-y": `${wide[1] - NODE / 2}px`,
  } as CSSProperties;

  return (
    <li
      aria-label={`Day ${reward.day}: ${describe(reward)}${done ? ", earned" : next ? ", next" : ""}`}
      className="absolute left-[var(--phone-x)] top-[var(--phone-y)] flex -translate-x-1/2 flex-col items-center sm:left-[var(--wide-x)] sm:top-[var(--wide-y)]"
      style={place}
    >
      <span className="relative grid place-items-center" style={{ width: NODE, height: NODE }}>
        {flairCode ? (
          <button
            type="button"
            onClick={() => onPreview(flairCode)}
            aria-label="See the On Air flair up close"
            className="press rounded-full transition-transform hover:scale-110"
          >
            <span aria-hidden>
              <Avatar
                name={user?.name}
                username={user?.username}
                avatarUrl={user?.avatarUrl}
                size={NODE}
                flair={{ code: flairCode, imageUrl: null }}
              />
            </span>
          </button>
        ) : (
          <span
            aria-hidden
            className="grid h-full w-full place-items-center rounded-full"
            style={{
              background: next ? "color-mix(in srgb, var(--accent) 18%, var(--surface))" : "var(--surface)",
              border: `2px solid ${done || next ? "var(--accent)" : "color-mix(in srgb, var(--fg-3) 55%, var(--surface))"}`,
              boxShadow: next ? "0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent)" : undefined,
            }}
          >
            <span className="grid place-items-center" style={{ opacity: done ? 0.5 : 1 }}>
              {reward.chest ? (
                <ChestIcon tier={reward.chest} size={32} opened={done} animate={false} />
              ) : (
                <Zap size={20} className="text-accent" fill="currentColor" />
              )}
            </span>
          </span>
        )}
        {done && (
          <span aria-hidden className="absolute -right-0.5 -top-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-green text-white">
            <Check size={12} strokeWidth={3} />
          </span>
        )}
      </span>
      <span
        aria-hidden
        className={`mt-1.5 whitespace-nowrap text-[12px] font-semibold leading-tight tabular-nums ${next ? "text-fg" : "text-fg-2"}`}
      >
        {reward.xp} XP
      </span>
      <span
        aria-hidden
        className={`whitespace-nowrap text-[11px] leading-tight tabular-nums ${next ? "font-medium text-accent" : "text-fg-3"}`}
      >
        Day {reward.day}
      </span>
    </li>
  );
}
