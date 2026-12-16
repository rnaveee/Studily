import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Flag, Trash2 } from "lucide-react";
import Avatar from "../../../components/Avatar";
import { useConfirm } from "../../../lib/confirm";
import { sessionDate } from "../../learn/sessions/sessionFormat";
import ReportModal from "../../moderation/ReportModal";
import { useDeletePost } from "./useFeed";
import type { FeedPost } from "./types";

export default function PostHeader({
  post,
  single = false,
  className = "",
}: {
  post: FeedPost;
  single?: boolean;
  className?: string;
}) {
  const confirm = useConfirm();
  const remove = useDeletePost();
  const navigate = useNavigate();
  const [reporting, setReporting] = useState(false);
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
    <header className={`flex items-center gap-2.5 py-2 pl-3 pr-1 ${className}`}>
      <Link
        to={post.mine ? "/profile" : `/users/${user.id}`}
        aria-label={`${name}'s profile`}
        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5"
      >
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
      {reporting && (
        <ReportModal
          target={{ kind: "POST", postId: post.id, name: user.username }}
          onClose={() => setReporting(false)}
        />
      )}
    </header>
  );
}
