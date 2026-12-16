import { Heart, MessageCircle } from "lucide-react";
import { useLikePost } from "./useFeed";
import type { FeedPost } from "./types";

const BUTTON =
  "flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium tabular-nums transition-colors hover:bg-surface-hi";

function counted(total: number, one: string, many: string) {
  return `${total} ${total === 1 ? one : many}`;
}

export default function PostActions({ post, onComments }: { post: FeedPost; onComments?: () => void }) {
  const like = useLikePost(post.id);
  const likes = counted(post.likeCount, "like", "likes");
  const comments = counted(post.commentCount, "comment", "comments");

  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => {
          if (!like.isPending) like.mutate(!post.liked);
        }}
        aria-pressed={post.liked}
        aria-label={`Like, ${likes}`}
        title={post.liked ? "Unlike" : "Like"}
        className={`${BUTTON} ${post.liked ? "text-red" : "text-fg-2"}`}
      >
        <Heart size={18} fill={post.liked ? "currentColor" : "none"} aria-hidden />
        {post.likeCount}
      </button>
      {onComments ? (
        <button
          type="button"
          onClick={onComments}
          aria-haspopup="dialog"
          aria-label={`Comments, ${comments}`}
          title="Comments"
          className={`${BUTTON} text-fg-2`}
        >
          <MessageCircle size={18} aria-hidden />
          {post.commentCount}
        </button>
      ) : (
        <span className="px-2.5 text-[13px] text-fg-3">{comments}</span>
      )}
    </div>
  );
}
