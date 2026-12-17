import { useFollow } from "./useFeed";
import type { FeedPost } from "./types";

export const HEADER_ACTION =
  "relative flex shrink-0 items-center gap-1 text-[12.5px] font-semibold transition-colors before:absolute before:-inset-x-2 before:-inset-y-3.5 before:content-[''] disabled:opacity-50";

export default function FollowButton({ post }: { post: FeedPost }) {
  const follow = useFollow(post.user.id);
  const name = post.user.name || post.user.username;

  if (post.relationship === "OUTGOING_PENDING") {
    return (
      <span className="shrink-0 text-[12.5px] font-medium text-fg-3" title={`Friend request sent to ${name}`}>
        Requested
      </span>
    );
  }
  if (post.relationship !== "NONE" && post.relationship !== "INCOMING_PENDING") return null;

  const theyAsked = post.relationship === "INCOMING_PENDING";
  return (
    <button
      type="button"
      onClick={() => follow.mutate()}
      disabled={follow.isPending}
      aria-label={theyAsked ? `Accept ${name}'s friend request` : `Follow ${name}`}
      title={theyAsked ? "Accept friend request" : "Sends a friend request"}
      className={`${HEADER_ACTION} text-accent hover:text-accent-2`}
    >
      {theyAsked ? "Accept" : "Follow"}
    </button>
  );
}
