import { useState } from "react";
import Modal from "../../../components/Modal";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostHeader from "./PostHeader";
import PostMedia, { slidesOf } from "./PostMedia";
import PostStudied from "./PostStudied";
import type { FeedPost } from "./types";

export default function PostViewer({
  post,
  start = 0,
  onClose,
}: {
  post: FeedPost;
  start?: number;
  onClose: () => void;
}) {
  const [slide, setSlide] = useState(start);
  const [playing, setPlaying] = useState(slidesOf(post)[start] === "clip");
  const name = post.user.name || post.user.username;

  return (
    <Modal
      onClose={onClose}
      label={`Post by ${name}`}
      variant="sheet"
      size="wide"
      padded={false}
      dismissOnBackdrop
      bodyClassName="overflow-hidden rounded-[inherit] lg:grid lg:h-[min(46rem,calc(var(--app-height,100dvh)-4rem))] lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)]"
    >
      <PostHeader post={post} className="pr-12 lg:col-start-2 lg:row-start-1" />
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
    </Modal>
  );
}
