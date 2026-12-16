import { useState } from "react";
import LiveSessionModal from "./LiveSessionModal";
import { STATUS_LABEL } from "./StatusDot";
import type { FriendActivity } from "./types";

export default function ProfileStatus({ friend }: { friend: FriendActivity }) {
  const [watching, setWatching] = useState(false);
  return (
    <>
      <p className="mt-1.5 text-[12.5px] font-medium text-fg-2">{STATUS_LABEL[friend.status]}</p>
      {friend.sessionViewable && (
        <button
          type="button"
          onClick={() => setWatching(true)}
          className="inline-flex min-h-[44px] items-center px-3 text-[12.5px] font-medium text-accent transition-colors hover:text-accent-2"
        >
          View session
        </button>
      )}
      {watching && <LiveSessionModal friend={friend} onClose={() => setWatching(false)} />}
    </>
  );
}
