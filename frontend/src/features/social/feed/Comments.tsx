import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { Flag, Send, Trash2 } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import QueryError from "../../../components/QueryError";
import { Skeleton } from "../../../components/Skeleton";
import { useConfirm } from "../../../lib/confirm";
import { timeAgo } from "../../../lib/format";
import ReportModal from "../../moderation/ReportModal";
import { isGone, useAddComment, useComments, useDeleteComment } from "./useFeed";
import type { FeedComment } from "./types";

const MAX_LENGTH = 500;
const COMMENT_BUTTON =
  "grid h-11 w-11 shrink-0 place-items-center rounded-lg text-fg-3 transition-colors hover:bg-surface-hi hover:text-fg disabled:opacity-50";

export default function Comments({ postId }: { postId: number }) {
  const comments = useComments(postId);
  const items = (comments.data?.pages.flatMap((page) => page.items) ?? []).slice().reverse();

  if (comments.isError && isGone(comments.error)) {
    return <p className="py-6 text-center text-[13px] text-fg-3">This post isn't available anymore.</p>;
  }

  return (
    <div className="space-y-3">
      {comments.isLoading ? (
        <div className="space-y-4 py-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-2.5">
              <Skeleton width={32} height={32} className="rounded-full" />
              <div className="space-y-2">
                <Skeleton width={90} height={10} />
                <Skeleton width={160} height={10} />
              </div>
            </div>
          ))}
        </div>
      ) : comments.isError && items.length === 0 ? (
        <QueryError onRetry={() => void comments.refetch()} />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-fg-3">No comments yet.</p>
      ) : (
        <>
          {comments.hasNextPage && (
            <button
              type="button"
              onClick={() => void comments.fetchNextPage()}
              disabled={comments.isFetchingNextPage}
              className="btn btn-ghost w-full"
              style={{ minHeight: 44 }}
            >
              {comments.isFetchingNextPage ? "Loading..." : "Show earlier comments"}
            </button>
          )}
          <ul className="space-y-1" aria-label="Comments">
            {items.map((comment) => (
              <CommentRow key={comment.id} postId={postId} comment={comment} />
            ))}
          </ul>
        </>
      )}
      <CommentForm postId={postId} />
    </div>
  );
}

function CommentRow({ postId, comment }: { postId: number; comment: FeedComment }) {
  const confirm = useConfirm();
  const remove = useDeleteComment(postId);
  const [reporting, setReporting] = useState(false);
  const { user } = comment;
  const name = user.name || user.username;
  const profile = comment.mine ? "/profile" : `/users/${user.id}`;

  async function askDelete() {
    const ok = await confirm({ title: "Delete this comment?", confirmLabel: "Delete", danger: true });
    if (ok) remove.mutate(comment.id);
  }

  return (
    <li className="flex items-start gap-1">
      <Link
        to={profile}
        aria-label={`${name}'s profile`}
        className="grid h-11 w-11 shrink-0 place-items-center"
      >
        <Avatar
          name={user.name}
          username={user.username}
          avatarUrl={user.avatarUrl}
          flair={user.flair}
          size={user.flair ? 40 : 32}
          className="text-[12px]"
        />
      </Link>
      <div className="min-w-0 flex-1 py-1.5">
        <p className="flex items-baseline gap-1.5">
          <span className="truncate text-[13px] font-semibold text-fg">{name}</span>
          <time dateTime={comment.createdAt} className="shrink-0 text-[11.5px] text-fg-3">
            {timeAgo(comment.createdAt)}
          </time>
        </p>
        <p className="whitespace-pre-wrap break-words text-[13.5px] leading-snug text-fg-2">{comment.content}</p>
      </div>
      {!comment.mine && (
        <button
          type="button"
          onClick={() => setReporting(true)}
          aria-label={`Report ${name}'s comment`}
          title="Report comment"
          className={COMMENT_BUTTON}
        >
          <Flag size={14} aria-hidden />
        </button>
      )}
      {comment.canDelete && (
        <button
          type="button"
          onClick={() => void askDelete()}
          disabled={remove.isPending}
          aria-label={comment.mine ? "Delete your comment" : `Delete ${name}'s comment`}
          title="Delete comment"
          className={COMMENT_BUTTON}
        >
          <Trash2 size={14} aria-hidden />
        </button>
      )}
      {reporting && (
        <ReportModal
          target={{ kind: "COMMENT", commentId: comment.id, name: user.username }}
          onClose={() => setReporting(false)}
        />
      )}
    </li>
  );
}

function CommentForm({ postId }: { postId: number }) {
  const add = useAddComment(postId);
  const [text, setText] = useState("");

  function send() {
    const content = text.trim();
    if (!content || add.isPending) return;
    add.mutate(content, { onSuccess: () => setText("") });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <form onSubmit={onSubmit} className="flex items-end gap-2">
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={MAX_LENGTH}
        rows={1}
        readOnly={add.isPending}
        aria-label="Write a comment"
        placeholder="Write a comment"
        className="input max-h-32 min-w-0 flex-1 resize-none"
        style={{ minHeight: 44, paddingBlock: 11, fieldSizing: "content" }}
      />
      <button
        type="submit"
        disabled={!text.trim() || add.isPending}
        aria-label="Send comment"
        title="Send comment"
        className="btn btn-primary shrink-0"
        style={{ minHeight: 44, minWidth: 44 }}
      >
        <Send size={16} aria-hidden />
      </button>
    </form>
  );
}
