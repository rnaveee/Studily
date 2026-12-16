import { useState } from "react";
import { Clapperboard, Film, Images } from "lucide-react";
import QueryError from "../../../components/QueryError";
import { useObjectUrl } from "../../../lib/useObjectUrl";
import { formatMinutes, sessionDate } from "../../learn/sessions/sessionFormat";
import PostViewer from "../feed/PostViewer";
import { useFeed, useFeedMedia } from "../feed/useFeed";
import type { FeedPost } from "../feed/types";

export default function ProfilePosts({
  userId,
  title,
  emptyHint,
}: {
  userId: number;
  title: string;
  emptyHint: string;
}) {
  const feed = useFeed(userId);
  const [openId, setOpenId] = useState<number | null>(null);
  const posts = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const open = posts.find((post) => post.id === openId);

  return (
    <section className="card" aria-label={title}>
      <h3 className="flex items-center gap-1.5 px-5 pb-1 pt-4 text-[13px] font-semibold text-fg">
        <Images size={14} className="text-fg-3" aria-hidden />
        {title}
      </h3>
      {feed.isLoading ? (
        <div className="grid grid-cols-3 gap-1 p-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block aspect-square rounded-lg" />
          ))}
        </div>
      ) : feed.isError && posts.length === 0 ? (
        <div className="p-3">
          <QueryError onRetry={() => void feed.refetch()} />
        </div>
      ) : posts.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-fg-3">{emptyHint}</p>
      ) : (
        <div className="p-3">
          <ul className="grid grid-cols-3 gap-1">
            {posts.map((post) => (
              <li key={post.id}>
                <PostTile post={post} onOpen={() => setOpenId(post.id)} />
              </li>
            ))}
          </ul>
          {feed.hasNextPage && (
            <button
              type="button"
              onClick={() => void feed.fetchNextPage()}
              disabled={feed.isFetchingNextPage}
              className="btn btn-ghost mt-2 w-full"
              style={{ minHeight: 44 }}
            >
              {feed.isFetchingNextPage ? "Loading..." : "Show more posts"}
            </button>
          )}
        </div>
      )}
      {open && <PostViewer post={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}

function PostTile({ post, onOpen }: { post: FeedPost; onOpen: () => void }) {
  const kind = post.hasPhoto ? "photo" : post.hasPoster ? "poster" : null;
  const still = useFeedMedia(post.id, kind);
  const url = useObjectUrl(still.data);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`Open post from ${sessionDate(post.startedAt)}, studied ${formatMinutes(post.studiedMinutes)}`}
      className="group relative block aspect-square w-full overflow-hidden rounded-lg bg-surface-hi"
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover transition-opacity group-hover:opacity-85" />
      ) : kind === null || still.isError ? (
        <span className="grid h-full place-items-center text-fg-3">
          <Film size={20} aria-hidden />
        </span>
      ) : (
        <span className="skeleton absolute inset-0 block rounded-none" />
      )}
      <span className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
        {formatMinutes(post.studiedMinutes)}
      </span>
      {post.hasVideo && (
        <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-black/60 text-white">
          <Clapperboard size={13} aria-hidden />
        </span>
      )}
    </button>
  );
}
