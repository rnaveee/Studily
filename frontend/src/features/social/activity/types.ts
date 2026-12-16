import type { FlairRef, StudySessionBlockDto, StudySessionMode, StudySessionStatus } from "../../../types";

export type ActivityStatus = "STUDYING" | "ONLINE" | "OFFLINE";

export interface FriendActivity {
  userId: number;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  flair: FlairRef | null;
  status: ActivityStatus;
  sessionViewable: boolean;
}

export interface PastSession {
  id: number;
  mode: StudySessionMode;
  startedAt: string;
  creditedMinutes: number;
}

export interface LiveSession {
  userId: number;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  flair: FlairRef | null;
  mode: StudySessionMode;
  status: StudySessionStatus;
  plannedBlocks: number;
  blockMinutes: number;
  breakMinutes: number;
  currentBlock: number;
  startedAt: string;
  blocks: Pick<StudySessionBlockDto, "index" | "status" | "startedAt" | "dueAt">[];
  creditedMinutes: number;
  tasksDone: number;
  tasksTotal: number;
  userPausedAt: string | null;
  serverNow: string;
}
