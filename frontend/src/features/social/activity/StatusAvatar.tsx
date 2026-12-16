import Avatar from "../../../components/Avatar";
import { flairArtKind } from "../../../lib/flairArt";
import StatusDot from "./StatusDot";
import type { FriendActivity } from "./types";

export const STATUS_AVATAR_BOX = 78;
const PLAIN = 54;
const RINGED = 64;
const ART = 69;

function displaySize(flair: FriendActivity["flair"]): number {
  if (!flair) return PLAIN;
  return !flair.imageUrl && flairArtKind(flair.code) ? ART : RINGED;
}

export default function StatusAvatar({ friend }: { friend: FriendActivity }) {
  const size = displaySize(friend.flair);
  return (
    <span
      aria-hidden
      className="relative flex shrink-0 items-center justify-center text-[18px]"
      style={{ width: STATUS_AVATAR_BOX, height: STATUS_AVATAR_BOX }}
    >
      <Avatar
        name={friend.name}
        username={friend.username}
        avatarUrl={friend.avatarUrl}
        flair={friend.flair}
        size={size}
      />
      <StatusDot status={friend.status} box={STATUS_AVATAR_BOX} display={size} size={16} backdrop="var(--bg)" />
    </span>
  );
}
