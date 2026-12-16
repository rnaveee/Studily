import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import QueryError from "../../../components/QueryError";
import { Spinner } from "../../../components/Skeleton";
import Comments from "./Comments";
import PostCard from "./PostCard";
import { isGone, usePost } from "./useFeed";

export default function SinglePost({ postId }: { postId: number }) {
  const post = usePost(postId);
  const [playing, setPlaying] = useState(false);

  return (
    <section className="mx-auto w-full max-w-lg space-y-3" aria-label="Post">
      <Link to="/social" className="btn btn-ghost" style={{ minHeight: 44 }}>
        <ArrowLeft size={16} aria-hidden />
        All posts
      </Link>
      {post.data ? (
        <>
          <PostCard
            post={post.data}
            playing={playing}
            onPlay={() => setPlaying(true)}
            onStop={() => setPlaying(false)}
            single
          />
          <div className="card p-3">
            <Comments postId={postId} />
          </div>
        </>
      ) : post.isError && !isGone(post.error) ? (
        <QueryError onRetry={() => void post.refetch()} />
      ) : post.isError ? (
        <p className="card px-6 py-10 text-center text-[13px] text-fg-3">This post isn't available anymore.</p>
      ) : (
        <div className="flex justify-center py-10">
          <Spinner label="Loading post" />
        </div>
      )}
    </section>
  );
}
