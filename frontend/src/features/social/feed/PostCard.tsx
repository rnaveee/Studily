import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock, Film, Flag, Image, Trash2 } from "lucide-react";
import Avatar from "../../../components/Avatar";
import Modal from "../../../components/Modal";
import { useConfirm } from "../../../lib/confirm";
import { formatMinutes, sessionDate } from "../../learn/sessions/sessionFormat";
import ReportModal from "../../moderation/ReportModal";
import Comments from "./Comments";
import PostActions from "./PostActions";
import PostMedia, { type MediaView } from "./PostMedia";
import { useDeletePost } from "./useFeed";
import type { FeedPost } from "./types";

const VIEWS = [
  { view: "clip", label: "Show clip", Icon: Film },
  { view: "photo", label: "Show photo", Icon: Image },
] as const;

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
  const [view, setView] = useState<MediaView>(post.hasVideo ? "clip" : "photo");
  const [reporting, setReporting] = useState(false);
  const [commenting, setCommenting] = useState(false);
  const navigate = useNavigate();
  const { user } = post;
  const name = user.name || user.username;

  function show(next: MediaView) {
    if (next !== view) onStop();
    setView(next);
  }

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

      <PostMedia post={post} view={view} playing={playing} onPlay={onPlay} />

      <p className="flex items-center gap-1.5 px-3 pt-3 text-[13px] font-medium text-fg-2">
        <Clock size={14} className="text-accent" aria-hidden />
        Studied {formatMinutes(post.studiedMinutes)}
      </p>

      <footer className="flex min-h-[48px] items-center justify-between gap-2 px-1">
        <PostActions post={post} onComments={single ? undefined : () => setCommenting(true)} />
        {post.hasVideo && post.hasPhoto && (
          <span className="flex" role="group" aria-label="Clip or photo">
            {VIEWS.map(({ view: option, label, Icon }) => (
              <button
                key={option}
                type="button"
                onClick={() => show(option)}
                aria-label={label}
                aria-pressed={view === option}
                title={label}
                className="grid h-11 w-11 place-items-center"
              >
                <span
                  className={`grid h-8 w-8 place-items-center rounded-lg transition-colors ${
                    view === option ? "text-accent" : "text-fg-3 hover:text-fg"
                  }`}
                  style={
                    view === option
                      ? { background: "color-mix(in srgb, var(--accent) 12%, transparent)" }
                      : undefined
                  }
                >
                  <Icon size={16} aria-hidden />
                </span>
              </button>
            ))}
          </span>
        )}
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
