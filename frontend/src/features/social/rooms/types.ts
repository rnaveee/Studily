import type { FlairRef, StudySessionDto, StudySessionMode, StudySessionStatus } from "../../../types";

export interface RoomMemberSession {
  mode: StudySessionMode;
  status: StudySessionStatus;
  plannedBlocks: number;
  blockMinutes: number;
  breakMinutes: number;
  currentBlock: number;
  startedAt: string;
  blocks: Pick<StudySessionDto["blocks"][number], "index" | "status" | "startedAt" | "dueAt">[];
  creditedMinutes: number;
  tasksDone: number;
  tasksTotal: number;
  tasks: { text: string; done: boolean }[];
  userPausedAt: string | null;
  serverNow: string;
}

export interface RoomMember {
  userId: number;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  flair: FlairRef | null;
  studying: boolean;
  inRoom: boolean;
  minutes: number;
  session: RoomMemberSession | null;
}

export interface Room {
  code: string;
  createdAt: string;
  closed: boolean;
  boostPercent: number;
  serverNow: string;
  members: RoomMember[];
}

export interface RoomPreview {
  code: string;
  hostName: string | null;
  mode: StudySessionMode;
  plannedBlocks: number;
  studying: number;
  members: { name: string | null; username: string; avatarUrl: string | null; flair: FlairRef | null }[];
  full: boolean;
  closed: boolean;
  member: boolean;
}

export interface RoomEntry {
  room: Room;
  session: StudySessionDto;
}
