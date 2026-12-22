import { useEffect, useMemo, useState } from "react";
import { Copy, Download, Share2 } from "../../../components/icons";
import Modal, { useModalClose } from "../../../components/Modal";
import { Skeleton } from "../../../components/Skeleton";
import { useAuth } from "../../../lib/auth";
import { canCopyImages, copyImage, downloadImage, shareImageFile } from "../../../lib/shareImage";
import { toast } from "../../../lib/toast";
import { dayKey } from "../../calendar/entries";
import { cardMembers, renderRoomCard } from "./roomImage";
import { useRoom } from "./useRoom";
import type { Room } from "./types";

export interface RoomEndCardProps {
  sessionId: number;
  roomCode: string;
  onDone: () => void;
}

export default function RoomEndCard({ roomCode, onDone }: RoomEndCardProps) {
  return <RoomCardModal roomCode={roomCode} onClose={onDone} />;
}

export function RoomCardModal({ roomCode, onClose }: { roomCode: string; onClose: () => void }) {
  const room = useRoom(roomCode);

  return (
    <Modal onClose={onClose} title="Your study room" size="md">
      {room.data ? (
        <CardPreview room={room.data} />
      ) : room.isError || room.data === null ? (
        <p className="text-[13px] text-fg-2">Couldn't load the room. Your session is saved.</p>
      ) : (
        <Skeleton className="aspect-square w-full rounded-xl" />
      )}
      <DoneButton />
    </Modal>
  );
}

function DoneButton() {
  const close = useModalClose();
  return (
    <button type="button" onClick={close} className="btn btn-ghost btn-lg w-full" style={{ minHeight: 44 }}>
      Done
    </button>
  );
}

function shareSupported(): boolean {
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  return navigator.canShare({ files: [new File([], "card.png", { type: "image/png" })] });
}

function CardPreview({ room }: { room: Room }) {
  const { user } = useAuth();
  const members = useMemo(() => cardMembers(room, user?.id), [room, user?.id]);
  const drawn = JSON.stringify(members.map((m) => [m.userId, m.name, m.username, m.avatarUrl, m.flair, m.minutes]));
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [canShare] = useState(shareSupported);
  const filename = `studily-room-${dayKey(room.createdAt)}.png`;

  useEffect(() => {
    let cancelled = false;
    renderRoomCard(members, new Date(room.createdAt))
      .then((blob) => {
        if (cancelled) return;
        setFailed(false);
        setImage({ blob, url: URL.createObjectURL(blob) });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [drawn, room.createdAt]);

  useEffect(() => {
    if (!image) return;
    return () => URL.revokeObjectURL(image.url);
  }, [image]);

  if (!image) {
    return failed ? (
      <p className="text-[13px] text-fg-2">Couldn't build the image.</p>
    ) : (
      <Skeleton className="aspect-square w-full rounded-xl" />
    );
  }

  const { blob, url } = image;
  return (
    <>
      <img
        src={url}
        alt={`Studily room card: ${members.map((m) => `${m.name || m.username}, ${m.minutes} minutes`).join("; ")}`}
        className="mx-auto max-h-[60vh] w-auto max-w-full rounded-xl"
      />
      <div className="flex flex-wrap gap-2">
        {canCopyImages && (
          <button
            type="button"
            onClick={() =>
              copyImage(blob)
                .then(() => toast.success("Image copied"))
                .catch(() => toast.error("Couldn't copy the image"))
            }
            className="btn btn-ghost flex-1"
            style={{ minHeight: 44 }}
          >
            <Copy size={14} />
            Copy
          </button>
        )}
        <button type="button" onClick={() => downloadImage(blob, filename)} className="btn btn-primary flex-1" style={{ minHeight: 44 }}>
          <Download size={14} />
          Download
        </button>
        {canShare && (
          <button
            type="button"
            onClick={() => shareImageFile(blob, filename).catch(() => toast.error("Couldn't share the image"))}
            className="btn btn-ghost flex-1"
            style={{ minHeight: 44 }}
          >
            <Share2 size={14} />
            Share
          </button>
        )}
      </div>
    </>
  );
}
