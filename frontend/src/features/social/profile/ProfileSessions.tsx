import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Brain, Hourglass, Timer } from "../../../components/icons";
import QueryError from "../../../components/QueryError";
import { formatMinutes, MODE_LABEL, sessionDate } from "../../learn/sessions/sessionFormat";
import SessionHistoryList from "../../learn/sessions/SessionHistoryList";
import { useSessionHistory } from "../../progress/useProgress";
import { useFriendSessions } from "../activity/useActivity";

const OWN_SHOWN = 5;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card" aria-label={title}>
      <h3 className="flex items-center gap-1.5 px-5 pb-1 pt-4 text-[13px] font-semibold text-fg">
        <Brain size={14} className="text-fg-3" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}

export function FriendSessions({ userId, name }: { userId: number; name: string }) {
  const history = useFriendSessions(userId);
  const sessions = history.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Section title={`${name}'s study sessions`}>
      {history.isLoading ? (
        <p className="px-5 py-4 text-[13px] text-fg-3">Loading...</p>
      ) : history.isError && sessions.length === 0 ? (
        <div className="p-3">
          <QueryError onRetry={() => void history.refetch()} />
        </div>
      ) : sessions.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-fg-3">No study sessions to show.</p>
      ) : (
        <div className="px-5 pb-3">
          <ul className="divide-y divide-line">
            {sessions.map((session) => {
              const Icon = session.mode === "POMODORO" ? Timer : Hourglass;
              return (
                <li key={session.id} className="flex items-center gap-3 py-2.5">
                  <Icon size={15} className="shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <time dateTime={session.startedAt} className="block truncate text-[13px] font-medium text-fg">
                      {sessionDate(session.startedAt)}
                    </time>
                    <span className="block text-[11.5px] text-fg-3">{MODE_LABEL[session.mode]}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-fg-2">
                    {formatMinutes(session.creditedMinutes)}
                  </span>
                </li>
              );
            })}
          </ul>
          {history.hasNextPage && (
            <button
              type="button"
              onClick={() => void history.fetchNextPage()}
              disabled={history.isFetchingNextPage}
              className="btn btn-ghost mt-2 w-full"
              style={{ minHeight: 44 }}
            >
              {history.isFetchingNextPage ? "Loading..." : "Show more sessions"}
            </button>
          )}
        </div>
      )}
    </Section>
  );
}

export function MySessions() {
  const history = useSessionHistory();
  const sessions = history.data?.pages[0]?.items ?? [];

  return (
    <Section title="Your study sessions">
      {history.isLoading ? (
        <p className="px-5 py-4 text-[13px] text-fg-3">Loading...</p>
      ) : history.isError && sessions.length === 0 ? (
        <div className="p-3">
          <QueryError onRetry={() => void history.refetch()} />
        </div>
      ) : sessions.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-fg-3">
          No study sessions yet.{" "}
          <Link to="/study" className="text-accent transition-colors hover:text-accent-2">
            Start one
          </Link>
          .
        </p>
      ) : (
        <div className="px-5 pb-3">
          <SessionHistoryList items={sessions.slice(0, OWN_SHOWN)} />
          {(sessions.length > OWN_SHOWN || history.hasNextPage) && (
            <Link to="/study/sessions" className="btn btn-ghost mt-2 w-full" style={{ minHeight: 44 }}>
              See all sessions
            </Link>
          )}
        </div>
      )}
    </Section>
  );
}
