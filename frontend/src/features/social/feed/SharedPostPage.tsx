import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import Avatar from "../../../components/Avatar";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import { api } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { sessionDate } from "../../learn/sessions/sessionFormat";
import PostMedia, { slidesOf } from "./PostMedia";
import PostStudied from "./PostStudied";
import { SharedToken } from "./sharedToken";
import { isGone } from "./useFeed";
import type { FeedPost, SharedPost } from "./types";

export default function SharedPostPage() {
  const { token = "" } = useParams();
  const { user, loading } = useAuth();
  const post = useQuery({
    queryKey: ["feed", "shared", token],
    queryFn: () => api.get<SharedPost>(`/public/posts/${encodeURIComponent(token)}`),
    retry: (count, error) => !isGone(error) && count < 1,
  });

  return (
    <div className="mx-auto w-full max-w-lg space-y-3">
      {post.data ? (
        <SharedToken.Provider value={token}>
          <Shared key={token} data={post.data} />
        </SharedToken.Provider>
      ) : post.isError && !isGone(post.error) ? (
        <QueryError onRetry={() => void post.refetch()} />
      ) : post.isError ? (
        <p className="card px-6 py-10 text-center text-[13px] text-fg-3">This link isn't available anymore.</p>
      ) : (
        <div className="flex justify-center py-10">
          <Spinner label="Loading post" />
        </div>
      )}
      {!loading && !user && (
        <div className="card flex flex-wrap items-center gap-3 p-4">
          <p className="min-w-0 flex-1 text-[13px] text-fg-2">
            Studily is a free student planner and study timer.
          </p>
          <Link to="/signup" className="btn btn-primary" style={{ minHeight: 44 }}>
            Sign up free
          </Link>
        </div>
      )}
    </div>
  );
}

function Shared({ data }: { data: SharedPost }) {
  const { username, name, avatarUrl, flair } = data;
  const post: FeedPost = {
    ...data,
    id: 0,
    user: { id: 0, username, name, avatarUrl, flair },
    createdAt: data.startedAt,
    mine: false,
    likeCount: 0,
    liked: false,
    commentCount: 0,
    visibility: "FRIENDS",
    relationship: "NONE",
    requestId: null,
  };
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(slidesOf(post)[0] === "clip");
  const who = name || username;

  return (
    <article className="card overflow-hidden pb-3" aria-label={`Study session by ${who}`}>
      <header className="flex items-center gap-2.5 px-3 py-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center">
          <Avatar
            name={name}
            username={username}
            avatarUrl={avatarUrl}
            flair={flair}
            size={flair ? 44 : 36}
            className="text-[14px]"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold leading-tight text-fg">{who}</span>
          <time dateTime={post.startedAt} className="mt-0.5 block truncate text-[12px] leading-tight text-fg-3">
            {sessionDate(post.startedAt)}
          </time>
        </span>
      </header>
      <PostMedia
        post={post}
        index={slide}
        onIndex={setSlide}
        playing={playing}
        onPlay={() => setPlaying(true)}
        onStop={() => setPlaying(false)}
      />
      <PostStudied post={post} slide={slide} />
    </article>
  );
}
