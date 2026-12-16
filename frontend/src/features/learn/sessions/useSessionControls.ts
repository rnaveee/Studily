import { useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../lib/api";
import { useConfirm } from "../../../lib/confirm";
import { useNow } from "../../../lib/clock";
import { applyDelta, holdProgressMoments } from "../../../lib/progressDelta";
import { progressKeys } from "../../progress/useProgress";
import { sessionClock } from "./sessionClock";
import type { StudySessionDto, StudySessionResult, StudySessionTaskDto } from "../../../types";

export type { Phase } from "./sessionClock";

export function useSessionControls(session: StudySessionDto, receivedAt: number) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const skew = Date.parse(session.serverNow) - receivedAt;
  const now = useNow(1000) + skew;

  const { phase, color, startMs, dueMs, opensMs, ring } = sessionClock(session, now, skew);

  useEffect(() => {
    if (phase !== "expired") return;
    const sync = () => {
      qc.invalidateQueries({ queryKey: progressKeys.activeSession });
      qc.invalidateQueries({ queryKey: progressKeys.history });
      qc.invalidateQueries({ queryKey: progressKeys.streak });
    };
    sync();
    const id = window.setInterval(sync, 10_000);
    return () => window.clearInterval(id);
  }, [phase, qc]);

  useEffect(
    () => () => {
      if (qc.getQueryData(progressKeys.activeSession) === null) {
        qc.invalidateQueries({ queryKey: progressKeys.history });
        qc.invalidateQueries({ queryKey: progressKeys.streak });
      }
    },
    [qc],
  );

  function settle(result: StudySessionResult) {
    const s = result.session;
    const open = s.status === "ACTIVE" || s.status === "PAUSED";
    if (!open) holdProgressMoments();
    qc.setQueryData(progressKeys.activeSession, open ? s : null);
    qc.invalidateQueries({ queryKey: progressKeys.streak });
    qc.invalidateQueries({ queryKey: progressKeys.history });
    if (!open && s.roomCode) qc.invalidateQueries({ queryKey: ["study-rooms", s.roomCode] });
    applyDelta(result.delta, qc, { toastXp: open });
    return s;
  }

  const refresh = () => qc.invalidateQueries({ queryKey: progressKeys.activeSession });

  const checkin = useMutation({
    mutationFn: () => api.post<StudySessionResult>(`/study-sessions/${session.id}/checkin`),
    onSuccess: settle,
    onError: refresh,
  });

  const pause = useMutation({
    mutationFn: () => api.post<StudySessionDto>(`/study-sessions/${session.id}/pause`),
    onSuccess: (s) => qc.setQueryData(progressKeys.activeSession, s),
    onError: refresh,
  });

  const resume = useMutation({
    mutationFn: () => api.post<StudySessionDto>(`/study-sessions/${session.id}/resume`),
    onSuccess: (s) => qc.setQueryData(progressKeys.activeSession, s),
    onError: refresh,
  });

  const end = useMutation({
    mutationFn: () =>
      api.post<StudySessionResult>(
        session.roomCode ? `/study-rooms/${session.roomCode}/leave` : `/study-sessions/${session.id}/end`,
      ),
    onSuccess: settle,
    onError: refresh,
  });

  const toggleTask = useMutation({
    mutationFn: (v: { taskId: number; done: boolean }) =>
      api.patch<StudySessionResult>(`/study-sessions/${session.id}/tasks/${v.taskId}`, { done: v.done }),
    onMutate: (v) => {
      qc.setQueryData<StudySessionDto | null>(progressKeys.activeSession, (old) =>
        old
          ? {
              ...old,
              serverNow: new Date(Date.now() + skew).toISOString(),
              tasks: old.tasks.map((t) => (t.id === v.taskId ? { ...t, done: v.done } : t)),
            }
          : old,
      );
    },
    onSuccess: settle,
    onError: refresh,
  });

  const patchTasks = (fn: (tasks: StudySessionTaskDto[]) => StudySessionTaskDto[]) =>
    qc.setQueryData<StudySessionDto | null>(progressKeys.activeSession, (old) =>
      old ? { ...old, serverNow: new Date(Date.now() + skew).toISOString(), tasks: fn(old.tasks) } : old,
    );

  const addTask = useMutation({
    mutationFn: (text: string) => api.post<StudySessionDto>(`/study-sessions/${session.id}/tasks`, { text }),
    onSuccess: (s) => qc.setQueryData(progressKeys.activeSession, s),
    onError: refresh,
  });

  const renameTask = useMutation({
    mutationFn: (v: { taskId: number; text: string }) =>
      api.patch<StudySessionResult>(`/study-sessions/${session.id}/tasks/${v.taskId}`, { text: v.text }),
    onMutate: (v) => patchTasks((tasks) => tasks.map((t) => (t.id === v.taskId ? { ...t, text: v.text } : t))),
    onSuccess: settle,
    onError: refresh,
  });

  const removeTask = useMutation({
    mutationFn: (taskId: number) => api.del<StudySessionDto>(`/study-sessions/${session.id}/tasks/${taskId}`),
    onMutate: (taskId) => patchTasks((tasks) => tasks.filter((t) => t.id !== taskId)),
    onSuccess: (s) => qc.setQueryData(progressKeys.activeSession, s),
    onError: refresh,
  });

  async function endSession() {
    const ok = await confirm({
      title: session.roomCode ? "Leave this room?" : "End this study session?",
      message:
        (session.roomCode ? "This ends your study session. " : "") +
        "If you've studied at least 10 minutes of the current block, those minutes still count. Otherwise the block is dropped.",
      confirmLabel: session.roomCode ? "Leave room" : "End session",
      danger: true,
    });
    if (ok) end.mutate();
  }

  const busy = checkin.isPending || pause.isPending || resume.isPending || end.isPending;
  const canCheckIn = phase === "checkin" || phase === "late";
  const toggle: "pause" | "play" | null =
    phase === "focus" || phase === "break" ? "pause" : phase === "held" || phase === "paused" ? "play" : null;

  return {
    phase,
    color,
    now,
    startMs,
    dueMs,
    busy,
    canCheckIn,
    toggle,
    untilStart: startMs - now,
    untilCheckin: opensMs - now,
    ring,
    onToggle: () => (toggle === "pause" ? pause.mutate() : toggle === "play" ? resume.mutate() : undefined),
    onCheckIn: () => checkin.mutate(),
    onResume: () => resume.mutate(),
    onEnd: endSession,
    tasks: {
      tasks: session.tasks,
      adding: addTask.isPending,
      onToggle: (t: StudySessionTaskDto) => toggleTask.mutate({ taskId: t.id, done: !t.done }),
      onRename: (t: StudySessionTaskDto, text: string) => renameTask.mutate({ taskId: t.id, text }),
      onRemove: (t: StudySessionTaskDto) => removeTask.mutate(t.id),
      onAdd: (text: string) => addTask.mutate(text),
    },
  };
}

export type SessionControls = ReturnType<typeof useSessionControls>;
