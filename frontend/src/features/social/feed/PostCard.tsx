import { useState } from "react";
import Modal from "../../../components/Modal";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostHeader from "./PostHeader";
import PostMedia from "./PostMedia";
import PostStudied from "./PostStudied";
import PostViewer from "./PostViewer";
import type { FeedPost } from "./types";

export default function PostCard({
  post,
  playing,
  onPlay,
  onStop,
  single = false,
}: {
  post: FeedPost;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
  single?: boolean;
}) {
  const [slide, setSlide] = useState(0);
  const [commenting, setCommenting] = useState(false);
  const [open, setOpen] = useState(false);
  const name = post.user.name || post.user.username;

  function openPost() {
    onStop();
    setOpen(true);
  }

  return (
    <article className="card flex flex-col overflow-hidden" aria-label={`Study session by ${name}`}>
      <PostHeader post={post} single={single} />

      <PostMedia
        post={post}
        index={slide}
        onIndex={setSlide}
        playing={playing}
        onPlay={onPlay}
        onStop={onStop}
        onOpen={single ? undefined : openPost}
      />

      {single ? (
        <PostStudied post={post} slide={slide} />
      ) : (
        <button type="button" onClick={openPost} aria-haspopup="dialog" title="Open post" className="text-left">
          <PostStudied post={post} slide={slide} />
        </button>
      )}

      <footer className="flex min-h-[48px] items-center px-1">
        <PostActions post={post} onComments={single ? undefined : () => setCommenting(true)} />
      </footer>

      {commenting && (
        <Modal onClose={() => setCommenting(false)} title="Comments" variant="sheet" size="md">
          <Comments postId={post.id} />
        </Modal>
      )}
      {open && <PostViewer post={post} start={slide} onClose={() => setOpen(false)} />}
    </article>
  );
}
