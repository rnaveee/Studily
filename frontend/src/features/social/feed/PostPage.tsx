import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import BackButton from "../../../components/BackButton";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostHeader from "./PostHeader";
import PostMedia, { slidesOf } from "./PostMedia";
import PostStudied from "./PostStudied";
import { isGone, usePost } from "./useFeed";
import type { FeedPost } from "./types";

export default function PostPage() {
  const postId = Number(useParams().id);
  return <Post key={postId} postId={postId} />;
}

function Post({ postId }: { postId: number }) {
  const post = usePost(postId);

  return (
    <div className="space-y-3">
      <BackButton fallback="/social" />
      {post.data ? (
        <FullPost post={post.data} />
      ) : post.isError && !isGone(post.error) ? (
        <QueryError onRetry={() => void post.refetch()} />
      ) : post.isError ? (
        <p className="card px-6 py-10 text-center text-[13px] text-fg-3">This post isn't available anymore.</p>
      ) : (
        <div className="flex justify-center py-10">
          <Spinner label="Loading post" />
        </div>
      )}
    </div>
  );
}

function FullPost({ post }: { post: FeedPost }) {
  const start = (useLocation().state as { slide?: number } | null)?.slide ?? 0;
  const [slide, setSlide] = useState(start);
  const [playing, setPlaying] = useState(slidesOf(post)[start] === "clip");
  const name = post.user.name || post.user.username;

  return (
    <article
      aria-label={`Study session by ${name}`}
      className="card mx-auto max-w-lg overflow-hidden lg:grid lg:h-[min(46rem,calc(var(--app-height,100dvh)-10rem))] lg:max-w-none lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)]"
    >
      <PostHeader post={post} single className="lg:col-start-2 lg:row-start-1" />
      <div className="min-h-0 min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <PostMedia
          post={post}
          index={slide}
          onIndex={setSlide}
          playing={playing}
          onPlay={() => setPlaying(true)}
          onStop={() => setPlaying(false)}
          large
        />
      </div>
      <div className="min-h-0 overscroll-contain lg:col-start-2 lg:row-start-2 lg:overflow-y-auto">
        <PostStudied post={post} slide={slide} />
        <div className="flex min-h-[48px] items-center px-1">
          <PostActions post={post} />
        </div>
        <div className="border-t border-line p-3">
          <Comments postId={post.id} />
        </div>
      </div>
    </article>
  );
}
