import Avatar from "../../../components/Avatar";
import { flairArtKind } from "../../../lib/flairArt";
import type { ActivityStatus, FriendActivity } from "./types";

export const STATUS_LABEL: Record<ActivityStatus, string> = {
  STUDYING: "Studying",
  ONLINE: "Online",
  OFFLINE: "Offline",
};

const STATUS_COLOR: Record<ActivityStatus, string> = {
  STUDYING: "var(--orange-vivid)",
  ONLINE: "var(--green)",
  OFFLINE: "color-mix(in srgb, var(--fg-3) 55%, var(--bg))",
};

const OUTER = 66;
const BORDER = 3;
const PLAIN = 54;
const RINGED = 50;
const ART = 44;

export default function StatusAvatar({
  friend,
  status,
}: {
  friend: Pick<FriendActivity, "name" | "username" | "avatarUrl" | "flair">;
  status: ActivityStatus;
}) {
  const size = !friend.flair ? PLAIN : flairArtKind(friend.flair.code) ? ART : RINGED;
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full text-[18px]"
      style={{ width: OUTER, height: OUTER, border: `${BORDER}px solid ${STATUS_COLOR[status]}` }}
    >
      <Avatar
        name={friend.name}
        username={friend.username}
        avatarUrl={friend.avatarUrl}
        flair={friend.flair}
        size={size}
      />
    </span>
  );
}
