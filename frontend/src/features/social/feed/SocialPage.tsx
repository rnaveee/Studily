import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Brain, Film, MessageSquare, UserPlus } from "lucide-react";
import QueryError from "../../../components/QueryError";
import { Skeleton, Spinner } from "../../../components/Skeleton";
import { useAuth } from "../../../lib/auth";
import { useUnreadMessages } from "../../messages/useUnreadMessages";
import FriendsStrip from "../activity/FriendsStrip";
import { useFriendActivity } from "../activity/useActivity";
import { usePostingProgress } from "../../progress/useProgress";
import PostCard from "./PostCard";
import PostingRewards from "./PostingRewards";
import { useFeed } from "./useFeed";

const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

export default function SocialPage() {
  const unread = useUnreadMessages();
  const { guest } = useAuth();
  const [params] = useSearchParams();
  const postId = Number(params.get("post"));

  if (postId > 0 && !guest) return <Navigate to={`/posts/${postId}`} replace />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-fg">Social</h1>
        <Link
          to="/messages"
          aria-label={unread ? "Messages, unread" : "Messages"}
          className="btn btn-ghost relative"
          style={{ minHeight: 44, minWidth: 44 }}
        >
          <MessageSquare size={17} strokeWidth={1.8} aria-hidden />
          <span className="hidden sm:inline">Messages</span>
          {unread && (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red"
              style={{ border: "2px solid var(--bg)" }}
            />
          )}
        </Link>
      </div>

      <Home />
    </div>
  );
}

function Home() {
  return (
    <>
      <div className="-mt-5 mb-1 empty:hidden">
        <FriendsStrip />
      </div>

      <StartStudying />

      <Feed />
    </>
  );
}

function StartStudying() {
  const { data: posting } = usePostingProgress();
  const next = posting?.rewards.find((reward) => reward.day === posting.daysPosted + 1);

  return (
    <div className="card overflow-hidden">
      <Link
        to="/study"
        className="flex min-h-[56px] items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-hi"
      >
        <span
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-accent"
          style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
        >
          <Brain size={17} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-[13.5px] font-medium leading-snug text-fg">
          Start a study session and post it for your friends to see!
        </span>
        <ArrowRight size={16} className="shrink-0 text-fg-3" aria-hidden />
      </Link>
      {posting && next && <PostingRewards posting={posting} next={next} />}
    </div>
  );
}

function Feed() {
  const feed = useFeed();
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed;
  const [playing, setPlaying] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const posts = feed.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const end = endRef.current;
    if (!end || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage();
      },
      { root: end.closest("main"), rootMargin: "600px 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  if (feed.isLoading) return <FeedSkeleton />;
  if (feed.isError && posts.length === 0) return <QueryError onRetry={() => void feed.refetch()} />;
  if (posts.length === 0 && !hasNextPage) return <EmptyFeed />;

  return (
    <section aria-label="Posts" className="space-y-5">
      <div className={GRID}>
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            playing={playing === post.id}
            onPlay={() => setPlaying(post.id)}
            onStop={() => setPlaying((id) => (id === post.id ? null : id))}
          />
        ))}
      </div>

      <div ref={endRef} className="flex min-h-[44px] items-center justify-center">
        {isFetchNextPageError ? (
          <button type="button" onClick={() => void fetchNextPage()} className="btn btn-ghost" style={{ minHeight: 44 }}>
            Couldn't load more. Try again
          </button>
        ) : hasNextPage ? (
          <Spinner label="Loading more" />
        ) : (
          <p className="text-[12.5px] text-fg-3">That's everything for now.</p>
        )}
      </div>
    </section>
  );
}

function FeedSkeleton() {
  return (
    <div className={GRID} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="flex items-center gap-2.5 px-3 py-2">
            <span className="grid h-11 w-11 shrink-0 place-items-center">
              <Skeleton width={36} height={36} className="rounded-full" />
            </span>
            <div className="space-y-2">
              <Skeleton width={110} height={11} />
              <Skeleton width={84} height={9} />
            </div>
          </div>
          <Skeleton height="auto" className="aspect-video rounded-none sm:aspect-square" />
          <div className="flex min-h-[80px] flex-col justify-center gap-4 px-3">
            <Skeleton width={96} height={11} />
            <Skeleton width={72} height={11} />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyFeed() {
  const { user, guest } = useAuth();
  const friends = useFriendActivity(!!user?.emailVerified && !guest);

  if (guest) {
    return (
      <Empty icon={<Film size={22} aria-hidden />} title="See what your friends are studying">
        <p>Make a free account, add your friends, and their study sessions show up here.</p>
        <Link to="/signup" className="btn btn-primary mt-4" style={{ minHeight: 44 }}>
          Sign up
        </Link>
      </Empty>
    );
  }
  if (friends.data?.length === 0) {
    return (
      <Empty icon={<UserPlus size={22} aria-hidden />} title="Add friends to fill your feed">
        <p>When your friends post a study session, you'll see it here. Only friends can see your posts, unless you share a link to one.</p>
        <Link to="/friends" className="btn btn-primary mt-4" style={{ minHeight: 44 }}>
          Find friends
        </Link>
      </Empty>
    );
  }
  return (
    <Empty icon={<Film size={22} aria-hidden />} title="No posts yet">
      <p>Record a study session and you can post the timelapse here when it ends.</p>
      <Link to="/study" className="btn btn-primary mt-4" style={{ minHeight: 44 }}>
        Start studying
      </Link>
    </Empty>
  );
}

function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center text-[13px] text-fg-3">
      <span className="mb-3">{icon}</span>
      <h2 className="mb-1 text-[14.5px] font-semibold text-fg">{title}</h2>
      {children}
    </div>
  );
}
