import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "../../../lib/api";
import type { FriendActivity, LiveSession } from "./types";

const FRIENDS_POLL_MS = 30_000;
const SESSION_POLL_MS = 10_000;

export const activityKeys = {
  friends: ["activity", "friends"] as const,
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
