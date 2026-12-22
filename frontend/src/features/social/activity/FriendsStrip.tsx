import { useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus } from "../../../components/icons";
import { Skeleton } from "../../../components/Skeleton";
import { useAuth } from "../../../lib/auth";
import LiveSessionModal from "./LiveSessionModal";
import StatusAvatar, { STATUS_AVATAR_BOX } from "./StatusAvatar";
import { STATUS_LABEL } from "./StatusDot";
import { useFriendActivity } from "./useActivity";
import type { FriendActivity } from "./types";

const TILE =
  "press flex w-[76px] flex-col items-center gap-0.5 rounded-xl px-0.5 pb-1.5 pt-1 transition-colors hover:bg-surface-hi";

export default function FriendsStrip() {
  const { user, guest } = useAuth();
  const enabled = !!user?.emailVerified && !guest;
  const { data, isLoading } = useFriendActivity(enabled);
  const [watching, setWatching] = useState<FriendActivity | null>(null);

  if (!enabled) return null;

  if (isLoading) {
    return (
      <div className="-mx-2 flex overflow-hidden p-1" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex w-[76px] shrink-0 flex-col items-center gap-0.5 px-0.5 pb-1.5 pt-1">
            <span className="flex items-center justify-center" style={{ height: STATUS_AVATAR_BOX }}>
              <Skeleton width={54} height={54} className="rounded-full" />
            </span>
            <Skeleton width={48} height={10} className="my-1" />
            <Skeleton width={36} height={8} className="my-1" />
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  return (
    <section aria-label="Friends' study activity">
      {data.length === 0 ? (
        <Link
          to="/friends"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-accent hover:text-accent-2"
        >
          <UserPlus size={15} />
          Add friends
        </Link>
      ) : (
        <ul className="-mx-2 flex overflow-x-auto overscroll-x-contain p-1">
          {data.map((f) => (
            <li key={f.userId} className="shrink-0">
              {f.sessionViewable ? (
                <button
                  type="button"
                  className={TILE}
                  aria-label={`${f.name || f.username}, ${STATUS_LABEL[f.status]}. View session`}
                  onClick={() => setWatching(f)}
                >
                  <Tile friend={f} />
                </button>
              ) : (
                <Link
                  to={`/users/${f.userId}`}
                  className={TILE}
                  aria-label={`${f.name || f.username}, ${STATUS_LABEL[f.status]}`}
                >
                  <Tile friend={f} />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}

      {watching && <LiveSessionModal friend={watching} onClose={() => setWatching(null)} />}
    </section>
  );
}

function Tile({ friend }: { friend: FriendActivity }) {
  return (
    <>
      <StatusAvatar friend={friend} />
      <span className="w-full text-center">
        <span className="block truncate text-[12px] leading-tight text-fg-2">{friend.name || friend.username}</span>
        <span className="mt-0.5 block text-[11px] leading-tight text-fg-3">{STATUS_LABEL[friend.status]}</span>
      </span>
    </>
  );
}
