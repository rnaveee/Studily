import { useEffect } from "react";

export interface RecordingFinishProps {
  sessionId: number;
  onDone: () => void;
}

export default function RecordingFinish({ onDone }: RecordingFinishProps) {
  useEffect(onDone, [onDone]);
  return null;
}
