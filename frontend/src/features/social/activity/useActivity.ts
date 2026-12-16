import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "../../../lib/api";
import type { Page } from "../../../types";
import type { FriendActivity, LiveSession, PastSession } from "./types";

const FRIENDS_POLL_MS = 30_000;
const SESSION_POLL_MS = 10_000;
const PAST_PAGE_SIZE = 5;

export const activityKeys = {
  friends: ["activity", "friends"] as const,
  past: (userId: number) => ["activity", "past", userId] as const,
  session: (userId: number) => ["activity", "session", userId] as const,
};

export function sessionEnded(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function useFriendActivity(enabled: boolean) {
  return useQuery({
    queryKey: activityKeys.friends,
    queryFn: () => api.get<FriendActivity[]>("/activity/friends"),
    enabled,
    staleTime: 0,
    refetchInterval: FRIENDS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useFriendStatus(userId: number, enabled: boolean): FriendActivity | undefined {
  const { data } = useFriendActivity(enabled);
  return enabled ? data?.find((f) => f.userId === userId) : undefined;
}

export function useFriendSessions(userId: number) {
  return useInfiniteQuery({
    queryKey: activityKeys.past(userId),
    queryFn: ({ pageParam }) =>
      api.get<Page<PastSession>>(
        `/activity/friends/${userId}/sessions?page=${pageParam}&size=${PAST_PAGE_SIZE}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.hasMore ? all.length : undefined),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  });
}

export function useLiveSession(userId: number) {
  return useQuery({
    queryKey: activityKeys.session(userId),
    queryFn: () => api.get<LiveSession>(`/activity/friends/${userId}/session`),
    staleTime: 0,
    gcTime: 0,
    retry: (count, error) => !sessionEnded(error) && count < 1,
    refetchInterval: (query) => (sessionEnded(query.state.error) ? false : SESSION_POLL_MS),
    refetchOnWindowFocus: true,
  });
}
