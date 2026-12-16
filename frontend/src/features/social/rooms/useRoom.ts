import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../../lib/api";
import { progressKeys } from "../../progress/useProgress";
import type { StartStudySessionRequest } from "../../../types";
import type { Room, RoomEntry, RoomPreview } from "./types";

export const MAX_PEOPLE = 10;

const POLL_MS = 30_000;

export const roomKeys = {
  room: (code: string) => ["study-rooms", code] as const,
  preview: (code: string) => ["study-rooms", code, "preview"] as const,
};

function retryUnlessRefused(count: number, err: unknown) {
  return count < 1 && !(err instanceof ApiError && err.status < 500);
}

export function isMissing(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}

export function useRoom(code: string) {
  return useQuery({
    queryKey: roomKeys.room(code),
    queryFn: async () => {
      try {
        return await api.get<Room>(`/study-rooms/${code}`);
      } catch (err) {
        if (isMissing(err)) return null;
        throw err;
      }
    },
    staleTime: 0,
    retry: retryUnlessRefused,
    refetchOnWindowFocus: true,
    refetchInterval: (q) => (q.state.data ? POLL_MS : false),
  });
}

export function useRoomPreview(code: string, enabled: boolean) {
  return useQuery({
    queryKey: roomKeys.preview(code),
    queryFn: () => api.get<RoomPreview>(`/study-rooms/${code}/preview`),
    enabled,
    staleTime: POLL_MS / 2,
    retry: retryUnlessRefused,
    refetchInterval: (q) => (q.state.data ? POLL_MS : false),
  });
}

export function useEnterRoom(code: string | null, onEntered?: (code: string) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: StartStudySessionRequest) =>
      api.post<RoomEntry>(code === null ? "/study-rooms" : `/study-rooms/${code}/join`, req),
    onSuccess: ({ room, session }) => {
      qc.setQueryData(progressKeys.activeSession, session);
      qc.setQueryData(roomKeys.room(room.code), room);
      qc.invalidateQueries({ queryKey: progressKeys.history });
      onEntered?.(room.code);
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: progressKeys.activeSession });
      if (code !== null) qc.invalidateQueries({ queryKey: roomKeys.room(code) });
    },
  });
}
