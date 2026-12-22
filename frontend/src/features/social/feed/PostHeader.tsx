import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Flag, Globe, Trash2 } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import { useConfirm } from "../../../lib/confirm";
import { sessionDate } from "../../learn/sessions/sessionFormat";
import ReportModal from "../../moderation/ReportModal";
import FollowButton, { HEADER_ACTION } from "./FollowButton";
import { useDeletePost } from "./useFeed";
import { VISIBILITY_ICON } from "./visibility";
import VisibilityModal from "./VisibilityModal";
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
  const [choosing, setChoosing] = useState(false);
  const { user } = post;
  const VisibilityIcon = VISIBILITY_ICON[post.visibility];
  const name = user.name || user.username;
  const profile = post.mine ? "/profile" : `/users/${user.id}`;

  async function askDelete() {
    const ok = await confirm({
      title: "Delete this post?",
      message: "It disappears for everyone who can see it, and its clip, photo, likes and comments are deleted.",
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
      <Link to={profile} tabIndex={-1} aria-hidden className="grid h-11 w-11 shrink-0 place-items-center">
        <Avatar
          name={user.name}
          username={user.username}
          avatarUrl={user.avatarUrl}
          flair={user.flair}
          size={user.flair ? 44 : 36}
          className="text-[14px]"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5 leading-tight">
          <Link
            to={profile}
            aria-label={`${name}'s profile`}
            className="truncate text-[13.5px] font-semibold text-fg transition-colors hover:text-accent"
          >
            {name}
          </Link>
          {post.mine ? (
            <button
              type="button"
              onClick={() => setChoosing(true)}
              aria-haspopup="dialog"
              aria-label={`Who can see this post: ${post.visibility === "PUBLIC" ? "Public" : "Friends only"}`}
              title="Change who can see this post"
              className={`${HEADER_ACTION} text-fg-3 hover:text-fg`}
            >
              <VisibilityIcon size={12} aria-hidden />
              {post.visibility === "PUBLIC" ? "Public" : "Friends"}
            </button>
          ) : (
            <FollowButton post={post} />
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-[12px] leading-tight text-fg-3">
          <time dateTime={post.startedAt} className="truncate">
            {sessionDate(post.startedAt)}
          </time>
          {post.visibility === "PUBLIC" && !post.mine && (
            <Globe size={11} className="shrink-0" role="img" aria-label="Public post" />
          )}
        </div>
      </div>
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
      {choosing && <VisibilityModal post={post} onClose={() => setChoosing(false)} />}
      {reporting && (
        <ReportModal
          target={{ kind: "POST", postId: post.id, name: user.username }}
          onClose={() => setReporting(false)}
        />
      )}
    </header>
  );
}
