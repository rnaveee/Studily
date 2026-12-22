import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Copy, DoorClosed, ImageDown, Link2, Share2, Users, Zap } from "../../../components/icons";
import Avatar from "../../../components/Avatar";
import QueryError from "../../../components/QueryError";
import { Skeleton } from "../../../components/Skeleton";
import { ApiError } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { forgetRoom } from "../../../lib/next";
import { toast } from "../../../lib/toast";
import ActiveSessionCard from "../../learn/sessions/ActiveSessionCard";
import { formatMinutes } from "../../learn/sessions/sessionFormat";
import { useActiveSession, useProgressEnabled } from "../../progress/useProgress";
import NotFoundPage from "../../static/NotFoundPage";
import JoinRoomForm from "./JoinRoomForm";
import { RoomCardModal } from "./RoomEndCard";
import RoomCodeForm from "./RoomCodeForm";
import RoomMemberCard, { PastMemberRow } from "./RoomMemberCard";
import { cleanRoomCode, ROOM_CODE_LENGTH, roomLink } from "./roomCode";
import { isMissing, MAX_PEOPLE, useRoom, useRoomPreview } from "./useRoom";
import type { Room, RoomPreview } from "./types";

export default function RoomPage() {
  const { user, guest } = useAuth();
  const enabled = useProgressEnabled();
  const code = cleanRoomCode(useParams().code ?? "");
  const settled = !!user?.emailVerified && user.welcomed !== false;

  useEffect(() => {
    if (settled) forgetRoom();
  }, [settled]);

  if (!user && guest) {
    return (
      <Notice icon={<Users size={20} />} title="Sign in to join this study room">
        <p>You're looking around as a guest. Log in or make a free account and we'll bring you back here.</p>
        <div className="flex gap-2">
          <Link to="/login" className="btn btn-ghost min-h-[44px] flex-1">
            Log in
          </Link>
          <Link to="/signup" className="btn btn-primary min-h-[44px] flex-1">
            Sign up
          </Link>
        </div>
      </Notice>
    );
  }
  if (!enabled) return <NotFoundPage />;
  if (code.length !== ROOM_CODE_LENGTH) return <RoomMissing />;
  return <RoomGate key={code} code={code} />;
}

function RoomGate({ code }: { code: string }) {
  const room = useRoom(code);
  const outsider = room.data === null;
  const preview = useRoomPreview(code, outsider);

  if (room.data) return <RoomView room={room.data} receivedAt={room.dataUpdatedAt} />;
  if (outsider && preview.data) return <PreviewView preview={preview.data} />;
  if (isMissing(preview.error)) return <RoomMissing />;
  if (outsider ? preview.isError : room.isError) {
    return (
      <QueryError
        message={preview.error instanceof ApiError ? preview.error.message : undefined}
        onRetry={() => {
          if (outsider) preview.refetch();
          else room.refetch();
        }}
      />
    );
  }
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton height={120} className="w-full rounded-2xl" />
      <Skeleton height={260} className="w-full rounded-2xl" />
    </div>
  );
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="card mx-auto mt-4 max-w-md p-6 text-center sm:p-8">
      <span
        className="mx-auto flex h-11 w-11 items-center justify-center rounded-full text-accent"
        style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
      >
        {icon}
      </span>
      <h1 className="mt-4 text-[16px] font-semibold text-fg">{title}</h1>
      <div className="mt-2 space-y-4 text-[13px] leading-relaxed text-fg-2">{children}</div>
    </div>
  );
}

function OtherRoom() {
  const navigate = useNavigate();
  return <RoomCodeForm onOpen={(code) => navigate(`/rooms/${code}`)} />;
}

function RoomMissing() {
  return (
    <Notice icon={<DoorClosed size={20} />} title="Room not found">
      <p>Check the link or code for typos, or ask your friend for a new one.</p>
      <OtherRoom />
    </Notice>
  );
}

function PreviewView({ preview }: { preview: RoomPreview }) {
  if (preview.closed) {
    return (
      <Notice icon={<DoorClosed size={20} />} title="This room is closed">
        <p>Rooms close after 30 minutes without anyone in them. Start a new one from the Study page.</p>
        <OtherRoom />
      </Notice>
    );
  }

  const names = preview.members.map((m) => m.name || m.username);
  return (
    <div className="card mx-auto max-w-md p-5 sm:p-6">
      <div className="mb-5 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Study room</p>
        <h1 className="display mt-1.5 break-words text-[22px] font-bold leading-snug text-fg">
          {preview.hostName ? `${preview.hostName}'s room` : "Join this room"}
        </h1>
        {preview.members.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {preview.members.map((m) => (
              <Avatar key={m.username} name={m.name} username={m.username} avatarUrl={m.avatarUrl} flair={m.flair} size={40} />
            ))}
          </div>
        )}
        <p className="mt-3 break-words text-[13px] leading-snug text-fg-2">
          {names.length === 0
            ? "Nobody is here right now. Join to get it going again."
            : `${listNames(names)} ${names.length === 1 ? "is" : "are"} here, ${preview.studying} studying right now.`}
        </p>
      </div>
      {preview.full ? (
        <p className="rounded-xl bg-surface-hi px-4 py-3 text-center text-[13px] text-fg-2">
          This room is full. It fits {MAX_PEOPLE} people, so check back when someone leaves.
        </p>
      ) : (
        <div className="border-t border-line pt-5">
          <JoinRoomForm
            code={preview.code}
            defaults={{ mode: preview.mode, plannedBlocks: preview.plannedBlocks }}
          />
        </div>
      )}
    </div>
  );
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

function RoomView({ room, receivedAt }: { room: Room; receivedAt: number }) {
  const { user } = useAuth();
  const active = useActiveSession();
  const [cardOpen, setCardOpen] = useState(false);
  const mine = active.data?.roomCode === room.code ? active.data : null;
  const others = room.members.filter((m) => m.userId !== user?.id);
  const here = others.filter((m) => m.inRoom);
  const past = room.members.filter((m) => !m.inRoom && (m.userId !== user?.id || !mine));
  const me = room.members.find((m) => m.userId === user?.id);

  return (
    <div className="space-y-4">
      <RoomHeader room={room} joined={!!mine} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        {mine ? (
          <ActiveSessionCard session={mine} receivedAt={active.dataUpdatedAt} inRoomPage />
        ) : (
          <div className="card p-5">
            <h2 className="text-[15px] font-semibold text-fg">
              {room.closed ? "This room is closed" : "You're not in the room right now"}
            </h2>
            <p className="mt-1 text-[13px] leading-snug text-fg-2">
              You studied {formatMinutes(me?.minutes ?? 0)} here.
              {!room.closed && " Rejoin to start a new session with everyone."}
            </p>
            <button
              type="button"
              onClick={() => setCardOpen(true)}
              className="btn btn-ghost mt-3"
              style={{ minHeight: 44 }}
            >
              <ImageDown size={15} />
              Get the room card
            </button>
            {!room.closed && (
              <div className="mt-4 border-t border-line pt-4">
                {here.length >= MAX_PEOPLE ? (
                  <p className="text-[13px] text-fg-2">The room is full. You can rejoin when someone leaves.</p>
                ) : (
                  <JoinRoomForm code={room.code} label="Rejoin room" />
                )}
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 space-y-4">
          {here.length > 0 ? (
            <ul className="grid grid-cols-1 gap-3 sm:max-lg:grid-cols-2" aria-label="People in this room">
              {here.map(
                (m) =>
                  m.session && <RoomMemberCard key={m.userId} member={m} session={m.session} receivedAt={receivedAt} />,
              )}
            </ul>
          ) : (
            <div className="rounded-xl px-4 py-6 text-center" style={{ border: "1px dashed var(--line)" }}>
              <Users size={20} className="mx-auto text-fg-3" aria-hidden />
              <p className="mt-2 text-[13px] text-fg-2">
                {room.closed ? "Everyone has left." : "No one else is here yet. Share the link to invite friends."}
              </p>
            </div>
          )}

          {past.length > 0 && (
            <section className="rounded-xl border border-line bg-surface px-4 py-3" aria-labelledby="room-past">
              <h2 id="room-past" className="text-[12px] font-semibold text-fg">
                Studied here earlier
              </h2>
              <ul className="mt-1">
                {past.map((m) => (
                  <PastMemberRow key={m.userId} member={m} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {cardOpen && <RoomCardModal roomCode={room.code} onClose={() => setCardOpen(false)} />}
    </div>
  );
}

function RoomHeader({ room, joined }: { room: Room; joined: boolean }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const link = roomLink(room.code);
  const people = room.members.filter((m) => m.inRoom).length;

  async function copy(what: "code" | "link") {
    const text = what === "code" ? room.code : link;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      toast.success(what === "code" ? "Code copied" : "Link copied");
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.info(text);
    }
  }

  async function share() {
    try {
      await navigator.share({ url: link, title: "Study with me on Studily" });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) toast.error("Couldn't open the share sheet");
    }
  }

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-[12px] text-fg-3">
            {room.closed ? "Closed" : `${people} of ${MAX_PEOPLE} here`}
          </p>
          <h1 className="text-[20px] font-bold text-fg">Study room</h1>
        </div>
        {!room.closed && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copy("code")}
              className="btn btn-ghost font-mono text-[14px] tracking-[0.12em]"
              aria-label={`Copy room code ${room.code}`}
              style={{ minHeight: 44 }}
            >
              {room.code}
              {copied === "code" ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <button type="button" onClick={() => copy("link")} className="btn btn-primary" style={{ minHeight: 44 }}>
              {copied === "link" ? <Check size={14} /> : <Link2 size={14} />}
              Copy link
            </button>
            {typeof navigator.share === "function" && (
              <button
                type="button"
                onClick={share}
                className="btn btn-ghost"
                aria-label="Share room link"
                style={{ minHeight: 44, minWidth: 44 }}
              >
                <Share2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>

      {joined && (
        <div
          className="mt-4 flex items-center gap-3 rounded-xl px-3.5 py-3"
          style={{
            background:
              room.boostPercent > 0
                ? "color-mix(in srgb, var(--orange-vivid) 12%, transparent)"
                : "var(--surface-hi)",
          }}
        >
          <Zap size={18} className={`shrink-0 ${room.boostPercent > 0 ? "text-orange" : "text-fg-3"}`} aria-hidden />
          <p className="text-[12.5px] leading-snug text-fg-2">
            <span className="font-semibold tabular-nums text-fg">
              {room.boostPercent > 0 ? `+${room.boostPercent}% XP` : "No group boost yet"}
            </span>
            {room.boostPercent > 0 ? " right now. " : ". "}
            Each person who studies with you for at least half of a block adds 10%, up to 40%.
          </p>
        </div>
      )}
    </section>
  );
}
