import { useEffect } from "react";

export interface RoomEndCardProps {
  sessionId: number;
  roomCode: string;
  onDone: () => void;
}

export default function RoomEndCard({ onDone }: RoomEndCardProps) {
  useEffect(onDone, [onDone]);
  return null;
}
