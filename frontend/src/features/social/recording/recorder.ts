import type { StudySessionDto } from "../../../types";

export function canRecord(): boolean {
  return false;
}

export function beginRecording(_session: StudySessionDto): void {}

export function hasRecording(_sessionId: number): boolean {
  return false;
}

export function discardPrepared(): void {}
