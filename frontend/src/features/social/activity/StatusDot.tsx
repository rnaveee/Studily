import type { ActivityStatus } from "./types";

export const STATUS_LABEL: Record<ActivityStatus, string> = {
  STUDYING: "Studying",
  ONLINE: "Online",
  OFFLINE: "Offline",
};

const STATUS_COLOR: Record<ActivityStatus, string> = {
  STUDYING: "var(--orange-vivid)",
  ONLINE: "var(--green)",
  OFFLINE: "color-mix(in srgb, var(--fg-3) 70%, var(--bg))",
};

export default function StatusDot({
  status,
  box,
  display,
  size,
  backdrop,
}: {
  status: ActivityStatus;
  box: number;
  display: number;
  size: number;
  backdrop: string;
}) {
  const offset = (box + display * Math.SQRT1_2 - size) / 2;
  return (
    <span
      aria-hidden
      className="absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: offset,
        top: offset,
        background: STATUS_COLOR[status],
        border: `3px solid ${backdrop}`,
      }}
    />
  );
}
