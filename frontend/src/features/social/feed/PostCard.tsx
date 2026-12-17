import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "../../../components/Modal";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostHeader from "./PostHeader";
import PostMedia from "./PostMedia";
import PostStudied from "./PostStudied";
import type { FeedPost } from "./types";

export default function PostCard({
  post,
  playing,
  onPlay,
  onStop,
}: {
  post: FeedPost;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
}) {
  const [slide, setSlide] = useState(0);
  const [commenting, setCommenting] = useState(false);
  const navigate = useNavigate();
  const name = post.user.name || post.user.username;

  function openPost() {
    onStop();
    navigate(`/posts/${post.id}`, { state: { slide } });
  }

  return (
    <article className="card flex flex-col overflow-hidden" aria-label={`Study session by ${name}`}>
      <PostHeader post={post} />

      <PostMedia
        post={post}
        index={slide}
        onIndex={setSlide}
        playing={playing}
        onPlay={onPlay}
        onStop={onStop}
        onOpen={openPost}
      />

      <button type="button" onClick={openPost} title="Open post" className="text-left">
        <PostStudied post={post} slide={slide} />
      </button>

      <footer className="flex min-h-[48px] items-center px-1">
        <PostActions post={post} onComments={() => setCommenting(true)} />
      </footer>

      {commenting && (
        <Modal onClose={() => setCommenting(false)} title="Comments" variant="sheet" size="md">
          <Comments postId={post.id} />
        </Modal>
      )}
    </article>
  );
}
