import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock, Flag, Trash2 } from "lucide-react";
import Avatar from "../../../components/Avatar";
import Modal from "../../../components/Modal";
import { useConfirm } from "../../../lib/confirm";
import { formatMinutes, sessionDate } from "../../learn/sessions/sessionFormat";
import ReportModal from "../../moderation/ReportModal";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostMedia, { slidesOf } from "./PostMedia";
import { useDeletePost } from "./useFeed";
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
  const confirm = useConfirm();
  const remove = useDeletePost();
  const [slide, setSlide] = useState(0);
  const slides = slidesOf(post);
  const [reporting, setReporting] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const navigate = useNavigate();
  const { user } = post;
  const name = user.name || user.username;

  async function askDelete() {
    const ok = await confirm({
      title: "Delete this post?",
      message: "It disappears from your friends' feeds, and its clip, photo, likes and comments are deleted.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    remove.mutate(post.id, {
      onSuccess: () => {
        if (single) navigate("/social", { replace: true });
      },
    });
  }

  return (
    <article className="card flex flex-col overflow-hidden" aria-label={`Study session by ${name}`}>
      <header className="flex items-center gap-2.5 py-2 pl-3 pr-1">
        <Link to={post.mine ? "/profile" : `/users/${user.id}`} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center">
            <Avatar
              name={user.name}
              username={user.username}
              avatarUrl={user.avatarUrl}
              flair={user.flair}
              size={user.flair ? 44 : 36}
              className="text-[14px]"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold leading-tight text-fg">{name}</span>
            <time dateTime={post.startedAt} className="mt-0.5 block truncate text-[12px] leading-tight text-fg-3">
              {sessionDate(post.startedAt)}
            </time>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => (post.mine ? void askDelete() : setReporting(true))}
          disabled={remove.isPending}
          aria-label={post.mine ? "Delete post" : `Report ${name}'s post`}
          title={post.mine ? "Delete post" : "Report post"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-fg-3 transition-colors hover:bg-surface-hi hover:text-fg disabled:opacity-50"
        >
          {post.mine ? <Trash2 size={15} aria-hidden /> : <Flag size={15} aria-hidden />}
        </button>
      </header>

      <PostMedia
        post={post}
        index={slide}
        onIndex={setSlide}
        playing={playing}
        onPlay={onPlay}
        onStop={onStop}
      />

      <p className="flex items-center gap-1.5 px-3 pt-3 text-[13px] font-medium text-fg-2">
        <Clock size={14} className="text-accent" aria-hidden />
        Studied {formatMinutes(post.studiedMinutes)}
        {slides.length > 1 && (
          <span aria-hidden className="ml-auto flex gap-1.5">
            {slides.map((kind, i) => (
              <span
                key={kind}
                className={`h-1.5 w-1.5 rounded-full transition-colors ${i === slide ? "bg-accent" : "bg-fg-3/40"}`}
              />
            ))}
          </span>
        )}
      </p>

      <footer className="flex min-h-[48px] items-center px-1">
        <PostActions post={post} onComments={single ? undefined : () => setCommenting(true)} />
      </footer>

      {commenting && (
        <Modal onClose={() => setCommenting(false)} title="Comments" variant="sheet" size="md">
          <Comments postId={post.id} />
        </Modal>
      )}
      {reporting && (
        <ReportModal
          target={{ kind: "POST", postId: post.id, name: user.username }}
          onClose={() => setReporting(false)}
        />
      )}
    </article>
  );
}
