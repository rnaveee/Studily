import RecordingFinish from "./recording/RecordingFinish";
import { hasRecording } from "./recording/recorder";
import PostToFeed from "./feed/PostToFeed";
import RoomEndCard from "./rooms/RoomEndCard";

export function hasAfterSession(sessionId: number, roomCode: string | null): boolean {
  return roomCode !== null || hasRecording(sessionId);
}

export default function AfterSession({
  sessionId,
  roomCode,
  onDone,
}: {
  sessionId: number;
  roomCode: string | null;
  onDone: () => void;
}) {
  if (roomCode !== null) return <RoomEndCard sessionId={sessionId} roomCode={roomCode} onDone={onDone} />;
  return (
    <RecordingFinish sessionId={sessionId} onDone={onDone} actions={<PostToFeed sessionId={sessionId} />} />
  );
}
