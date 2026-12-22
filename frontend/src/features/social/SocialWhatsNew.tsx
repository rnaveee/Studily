import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Check, Clock, Heart, MessageCircle, Play, Zap } from "../../components/icons";
import Avatar from "../../components/Avatar";
import Modal from "../../components/Modal";
import WhatsNewSlides, { type WhatsNewAction, type WhatsNewSlide } from "../../components/WhatsNewSlides";
import { useAuth } from "../../lib/auth";
import { WHATS_NEW_KEY } from "../../lib/whatsNew";
import Mascot from "../studilybot/Mascot";
import StatusAvatar from "./activity/StatusAvatar";
import { STATUS_LABEL } from "./activity/StatusDot";
import type { FriendActivity } from "./activity/types";

const SUPERSEDED_KEYS = ["studily.whatsnew.progress.v2", "studily.whatsnew.studilybot"];
const OPEN_EVENT = "studily:social-whats-new";
const QUIET_PATHS = ["/onboarding", "/profile/setup", "/welcome", "/survey", "/rooms"];
const LAUNCHED_AT = Date.parse("2026-12-16T22:55:00Z");

export function openSocialWhatsNew() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function hasSeen(): boolean {
  try {
    return localStorage.getItem(WHATS_NEW_KEY) === "1";
  } catch {
    return true;
  }
}

function mark(keys: string[]) {
  try {
    for (const key of keys) localStorage.setItem(key, "1");
  } catch {
    void 0;
  }
}

export default function SocialWhatsNew() {
  const { user, guest } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (!user || guest || open || hasSeen()) return;
    if (new Date(user.createdAt).getTime() > LAUNCHED_AT) {
      mark([WHATS_NEW_KEY]);
      return;
    }
    if (user.welcomed === false || QUIET_PATHS.some((path) => pathname.startsWith(path))) return;
    mark(SUPERSEDED_KEYS);
    setOpen(true);
  }, [user, guest, open, pathname]);

  if (!open) return null;

  return (
    <Modal
      onClose={() => {
        mark([WHATS_NEW_KEY]);
        setOpen(false);
      }}
      label="What's new: the social update"
      size="md"
      padded={false}
      showClose={false}
    >
      <WhatsNewSlides slides={SLIDES} actions={ACTIONS} />
    </Modal>
  );
}

const ACTIONS: WhatsNewAction[] = [
  { label: "Open Social", to: "/social" },
  { label: "Sharing settings", to: "/settings" },
];

const SLIDES: WhatsNewSlide[] = [
  {
    eyebrow: "The social update",
    title: "See who's studying",
    body: "Your friends now show up on your dashboard as Studying, Online or Offline. Tap someone who's studying to see their timer and how many tasks they've finished.",
    visual: <ActivityVisual />,
  },
  {
    eyebrow: "Session recordings",
    title: "Turn a session into a timelapse",
    body: "Choose to record when you start a solo session, and your camera makes a short timelapse while you work. Add a photo at the end, then download it, share it or post it. There's no sound, and it stays on your device until you post or share it.",
    visual: <RecordingVisual />,
  },
  {
    eyebrow: "Studily feed",
    title: "Post it to Social",
    body: "The new Social page shows study posts from your friends and public posts from other students. Like them, leave a comment, or open one for a bigger view. Your posts are for friends only unless you make them public. Your messages moved here too: use the button at the top of Social.",
    visual: <FeedVisual />,
  },
  {
    eyebrow: "Study rooms",
    title: "Study together",
    body: "Pick Together when you start a session and send friends the link or code. Everyone keeps their own timer and tasks, and you each earn 10% more XP for every other person studying with you, up to 40%.",
    visual: <RoomVisual />,
  },
  {
    eyebrow: "Profiles and privacy",
    title: "You choose what friends see",
    body: "Friends can now see your posts and past sessions on your profile. Sharing your status and sessions starts on, for friends only, and you can turn it off in Settings. If a post or comment isn't okay, tap its flag to report it.",
    visual: <SharingVisual />,
  },
];

function MiniCard({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`rounded-xl border border-line ${className}`}
      style={{ background: "var(--surface)", boxShadow: "var(--card-shadow)", ...style }}
    >
      {children}
    </div>
  );
}

function friend(userId: number, name: string, status: FriendActivity["status"], flair: string | null): FriendActivity {
  return {
    userId,
    username: name.toLowerCase(),
    name,
    avatarUrl: null,
    flair: flair ? { code: flair, imageUrl: null } : null,
    status,
    sessionViewable: false,
  };
}

const FRIENDS = [
  friend(1, "Maya", "STUDYING", "ring_aurora"),
  friend(2, "Leo", "ONLINE", null),
  friend(3, "Priya", "OFFLINE", null),
];

function ActivityVisual() {
  return (
    <div className="flex items-start justify-center gap-4">
      {FRIENDS.map((f) => (
        <div key={f.userId} className="flex w-[76px] flex-col items-center text-center">
          <StatusAvatar friend={f} />
          <span className="mt-1 text-[12.5px] font-semibold text-fg">{f.name}</span>
          <span className={`text-[11.5px] ${f.status === "STUDYING" ? "font-medium text-orange" : "text-fg-3"}`}>
            {STATUS_LABEL[f.status]}
          </span>
        </div>
      ))}
    </div>
  );
}

function Clip({ className = "", children }: { className?: string; children?: ReactNode }) {
  return (
    <div
      className={`relative flex items-end justify-center overflow-hidden ${className}`}
      style={{
        background:
          "linear-gradient(160deg, color-mix(in srgb, var(--accent) 55%, #14101f), color-mix(in srgb, var(--orange-vivid) 35%, #14101f))",
      }}
    >
      {children}
    </div>
  );
}

function RecordingVisual() {
  return (
    <MiniCard className="w-full max-w-[270px] overflow-hidden">
      <Clip className="h-[120px]">
        <Mascot state="thinking" size={88} still />
        <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 text-[10.5px] font-semibold text-white">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--red-vivid)" }} />
          Recording
        </span>
      </Clip>
      <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-fg-2">
        <Clock size={12} className="text-accent" />
        2h session
        <span className="ml-auto flex items-center gap-1 font-semibold text-fg">
          <Play size={10} fill="currentColor" strokeWidth={0} />
          Short timelapse
        </span>
      </div>
    </MiniCard>
  );
}

function FeedVisual() {
  const { user } = useAuth();
  return (
    <MiniCard className="w-full max-w-[240px] overflow-hidden">
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <Avatar name={user?.name ?? "You"} username={user?.username} avatarUrl={user?.avatarUrl} size={26} className="text-[11px]" />
        <span className="min-w-0 truncate text-[12px] font-semibold text-fg">{user?.name || user?.username || "You"}</span>
        <span className="ml-auto shrink-0 text-[10.5px] text-fg-3">Studied 2h</span>
      </div>
      <Clip className="h-[84px]">
        <Mascot state="excited" size={72} still />
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white">
            <Play size={13} fill="currentColor" strokeWidth={0} className="ml-0.5" />
          </span>
        </span>
      </Clip>
      <div className="flex items-center gap-3 px-2.5 py-1.5 text-[11.5px] font-medium tabular-nums text-fg-2">
        <span className="flex items-center gap-1 text-red">
          <Heart size={13} fill="currentColor" />8
        </span>
        <span className="flex items-center gap-1">
          <MessageCircle size={13} />3
        </span>
      </div>
    </MiniCard>
  );
}

function RoomVisual() {
  const { user } = useAuth();
  const members = [
    { name: user?.name || user?.username || "You", avatarUrl: user?.avatarUrl ?? null, clock: "18:24", progress: 26 },
    { name: "Maya", avatarUrl: null, clock: "09:10", progress: 63 },
    { name: "Leo", avatarUrl: null, clock: "21:45", progress: 13 },
  ];
  return (
    <MiniCard className="w-full max-w-[290px] p-3">
      <div className="flex items-center text-[12px] font-semibold text-fg">
        Study room
        <span className="badge badge-orange ml-auto inline-flex items-center gap-1 font-semibold">
          <Zap size={11} />
          +20% XP
        </span>
      </div>
      <div className="mt-2.5 space-y-2">
        {members.map((m) => (
          <div key={m.name} className="flex items-center gap-2">
            <Avatar name={m.name} avatarUrl={m.avatarUrl} size={24} className="text-[10px]" />
            <span className="w-16 truncate text-[11.5px] font-medium text-fg">{m.name}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hi">
              <span className="block h-full rounded-full" style={{ width: `${m.progress}%`, background: "var(--orange)" }} />
            </span>
            <span className="text-[11.5px] font-semibold tabular-nums text-fg-2">{m.clock}</span>
          </div>
        ))}
      </div>
    </MiniCard>
  );
}

function SharingVisual() {
  const rows = [
    { label: "Show friends when I'm online", on: true },
    { label: "Show friends when I'm studying", on: true },
    { label: "Let friends view my sessions", on: false },
  ];
  return (
    <MiniCard className="w-full max-w-[290px] divide-y divide-line">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-3 px-3 py-2.5 text-[12px] font-medium text-fg">
          {row.label}
          <span
            className="ml-auto flex h-5 w-9 shrink-0 items-center rounded-full px-0.5"
            style={{
              background: row.on ? "var(--accent)" : "color-mix(in srgb, var(--fg-3) 35%, transparent)",
              justifyContent: row.on ? "flex-end" : "flex-start",
            }}
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white">
              {row.on && <Check size={10} strokeWidth={3} style={{ color: "var(--accent)" }} />}
            </span>
          </span>
        </div>
      ))}
    </MiniCard>
  );
}
