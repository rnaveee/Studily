import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Images,
  Brain,
  GraduationCap,
  Users2,
  User,
  Settings,
  LogOut,
  LogIn,
  Compass,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useKeyboardViewport } from "../lib/keyboardDock";
import { rememberRoom } from "../lib/next";
import { prefersReducedMotion } from "../lib/motion";
import { useIsDesktop } from "../lib/useIsDesktop";
import { isAt } from "../lib/paths";
import Avatar from "./Avatar";
import ClientOnly from "./ClientOnly";
import GreenHeart from "../features/support/GreenHeart";
import Banners from "./Banners";
import NotificationBell from "./NotificationBell";
import NotificationPanel from "./NotificationPanel";
import ProgressWhatsNew from "../features/progress/ProgressWhatsNew";
import SocialWhatsNew from "../features/social/SocialWhatsNew";
import StudilyBotWhatsNew from "../features/studilybot/StudilyBotWhatsNew";
import StartSessionHost from "../features/learn/sessions/StartSessionHost";
import SurveyPrompt from "../features/survey/SurveyPrompt";
import InstallPrompt from "./InstallPrompt";
import ProgressHost from "../features/progress/ProgressHost";
import SessionChime from "../features/learn/sessions/SessionChime";
import SessionDock, { SessionHost } from "../features/learn/sessions/SessionDock";
import SidebarPeek from "../features/studilybot/SidebarPeek";
import WelcomeTour from "../features/welcome/WelcomeTour";
import { useWelcomeTourStep } from "../lib/welcomeTour";
import CoinBalance from "../features/progress/CoinBalance";
import MobileFooter from "./MobileFooter";
import ViewportDebug from "./ViewportDebug";
import { useUnreadMessages } from "../features/messages/useUnreadMessages";
import type { FriendRequestItem } from "../types";

const NAV = [
  { to: "/dashboard",  label: "Dashboard",  icon: LayoutDashboard, end: true },
  { to: "/semesters",  label: "Semesters",  icon: GraduationCap },
  { to: "/social",     label: "Social",     icon: Images, also: ["/messages", "/posts"] },
  { to: "/study",      label: "Study",      icon: Brain },
  { to: "/friends",    label: "Friends",    icon: Users2 },
  { to: "/profile",    label: "Profile",    icon: User },
];

const NAV_DOT_LABELS: Record<string, string> = {
  "/social": "unread messages",
  "/friends": "new friend requests",
};

const FULL_BLEED = [/^\/messages\/[^/]+$/];

const SUB_LINKS = [
  { label: "Discover", to: "/discover" },
  { label: "About",   to: "/about" },
  { label: "Terms",   to: "/terms" },
  { label: "Privacy", to: "/privacy" },
  { label: "Support", to: "/support" },
  { label: "Install", to: "/install" },
  { label: "Changelog", to: "/changelog" },
];

function useTypingInField() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const NON_TEXT = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "file", "color"]);
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.tagName === "TEXTAREA" || (el instanceof HTMLInputElement && !NON_TEXT.has(el.type)));
    const onFocusIn = (e: FocusEvent) => setTyping(isField(e.target));
    const onFocusOut = () => setTyping(false);
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, []);
  return typing;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const fromWelcome = (state as { returnTo?: string } | null)?.returnTo?.startsWith("/welcome") === true;
  const tourStep = useWelcomeTourStep();
  const desktop = useIsDesktop();
  const [notifOpen, setNotifOpen] = useState(false);
  const closeNotifs = useCallback(() => setNotifOpen(false), []);

  useEffect(() => setNotifOpen(false), [pathname]);

  useEffect(() => {
    if (user && user.welcomed === false && tourStep === null && !fromWelcome) {
      rememberRoom(pathname, user.id);
      navigate("/welcome", { replace: true });
    }
  }, [user, tourStep, fromWelcome, pathname, navigate]);
  const typing = useTypingInField();
  useKeyboardViewport();
  const outletRef = useRef<HTMLDivElement>(null);
  const sideNavRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [debug, setDebug] = useState(false);
  const debugTaps = useRef({ n: 0, t: 0 });

  function handleDebugTap() {
    const now = Date.now();
    debugTaps.current =
      now - debugTaps.current.t < 1500
        ? { n: debugTaps.current.n + 1, t: now }
        : { n: 1, t: now };
    if (debugTaps.current.n >= 5) {
      debugTaps.current = { n: 0, t: 0 };
      setDebug((d) => !d);
    }
  }

  const unreadMessages = useUnreadMessages({ poll: true });

  const incomingRequests = useQuery({
    queryKey: ["friends", "incoming"],
    queryFn: () => api.get<FriendRequestItem[]>("/friends/incoming"),
    enabled: !!user?.emailVerified,
    refetchInterval: 15000,
  });

  const NAV_DOTS: Record<string, boolean> = {
    "/social": unreadMessages,
    "/friends": (incomingRequests.data?.length ?? 0) > 0,
  };

  const fullBleed = FULL_BLEED.some((re) => re.test(pathname));

  useLayoutEffect(() => {
    const el = outletRef.current;
    if (!el) return;
    el.classList.remove("page-in");
    if (fullBleed || prefersReducedMotion()) return;
    void el.offsetWidth;
    el.classList.add("page-in");
  }, [pathname, fullBleed]);

  useEffect(() => {
    const active = sideNavRef.current?.querySelector<HTMLElement>(".nav-active");
    setIndicator(active ? { top: active.offsetTop, height: active.offsetHeight } : null);
  }, [pathname]);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="fixed inset-0 flex overflow-hidden" style={{ height: "var(--app-height)" }}>
      <aside
        className="hidden md:flex w-[220px] shrink-0 flex-col"
        style={{ background: "var(--surface)", borderRight: "1px solid var(--line)" }}
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 pl-5 pr-3 pt-4">
          <Link to="/onboarding" className="flex min-w-0 items-center gap-1.5">
            <img src="/studily-3a.svg" alt="" className="h-8 w-8 shrink-0" />
            <div className="font-mono text-[15px] font-bold tracking-tight text-fg">Studily</div>
          </Link>
          <ClientOnly>
            <CoinBalance />
          </ClientOnly>
        </div>

        <div className="flex w-fit flex-col gap-1.5 px-4 pb-2">
          <Link
            to="/support-studily"
            className="inline-flex h-8 items-center gap-1.5 rounded-full pl-2 pr-3 text-[12.5px] font-semibold transition-colors"
            style={{
              background: "color-mix(in srgb, var(--heart-green-2) 15%, transparent)",
              color: "color-mix(in srgb, var(--heart-green-1) 70%, var(--fg))",
            }}
          >
            <GreenHeart size={18} glow />
            Support Studily
          </Link>
          <a
            href="/discover"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex h-8 items-center gap-1.5 rounded-full pl-2 pr-2.5 text-[12.5px] font-semibold text-accent transition-colors"
            style={{ background: "color-mix(in srgb, var(--accent) 15%, transparent)" }}
          >
            <Compass size={16} className="transition-transform duration-300 group-hover:rotate-[40deg] motion-reduce:transition-none" aria-hidden="true" />
            Discover Studily
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
        <nav ref={sideNavRef} className="relative px-2 py-1 space-y-0.5">
          {indicator && (
            <span
              aria-hidden="true"
              className="nav-ind pointer-events-none absolute left-2 right-2 top-0 rounded-lg"
              style={{
                height: indicator.height,
                transform: `translateY(${indicator.top}px)`,
                background: "color-mix(in srgb, var(--accent) 10%, transparent)",
              }}
            />
          )}
          {NAV.map(({ to, label, icon: Icon, end, also }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-tour={to === "/study" ? "nav-study" : undefined}
              className={({ isActive }) =>
                [
                  "relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 select-none",
                  isActive || isAt(pathname, also)
                    ? "nav-active text-accent"
                    : "text-fg-2 hover:bg-surface-hi hover:text-fg",
                ].join(" ")
              }
            >
              <span className="relative inline-flex">
                <Icon size={15} strokeWidth={1.8} />
                {NAV_DOTS[to] && (
                  <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-red" />
                )}
              </span>
              {label}
              {NAV_DOTS[to] && <span className="sr-only">, {NAV_DOT_LABELS[to]}</span>}
            </NavLink>
          ))}
          {user && (
            <ClientOnly>
              <NotificationBell variant="nav" open={notifOpen} onToggle={() => setNotifOpen((o) => !o)} />
            </ClientOnly>
          )}
        </nav>
        <ClientOnly>
          <SessionDock placement="sidebar" />
        </ClientOnly>
        </div>

        <ClientOnly>
          <SidebarPeek />
        </ClientOnly>

        <div className="px-5 pb-3">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {SUB_LINKS.map(({ label, to }) => (
              <Link
                key={to}
                to={to}
                className="text-[11px] text-fg-3 transition-colors hover:text-fg"
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="mt-1.5 text-[10px] text-fg-3" suppressHydrationWarning>
            © {new Date().getFullYear()} Ryan Nave
          </div>
        </div>

        <div className="p-2 space-y-0.5" style={{ borderTop: "1px solid var(--line)" }}>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              [
                "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150",
                isActive ? "text-accent" : "text-fg-2 hover:bg-surface-hi hover:text-fg",
              ].join(" ")
            }
          >
            <Settings size={15} strokeWidth={1.8} />
            Settings
          </NavLink>

          {user ? (
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-fg-2 transition-all duration-150 hover:bg-surface-hi hover:text-fg"
            >
              <LogOut size={15} strokeWidth={1.8} />
              Sign out
            </button>
          ) : (
            <Link
              to="/login"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-fg-2 transition-all duration-150 hover:bg-surface-hi hover:text-fg"
            >
              <LogIn size={15} strokeWidth={1.8} />
              Log in
            </Link>
          )}

          {user && (
            <div className="flex items-center gap-2.5 px-3 py-2.5 mt-0.5">
              <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} flair={user.flair} size={24} className="text-[11px]" />
              <span className="truncate text-[12px] text-fg-2">@{user.username}</span>
            </div>
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header
          className="flex items-center justify-between px-4 pb-2.5 md:hidden"
          style={{
            background: "var(--surface)",
            borderBottom: "1px solid var(--line)",
            paddingTop: "calc(env(safe-area-inset-top, 0px) + 18px)",
          }}
        >
          <Link to="/onboarding" className="flex items-center" onClick={handleDebugTap}>
            <img src="/studily-3a.svg" alt="" className="h-8 w-8" />
            <div className="font-mono text-[15px] font-bold tracking-tight text-fg">Studily</div>
          </Link>

          <div className="flex min-w-0 flex-1 justify-center">
            <Link
              to="/support-studily"
              className="inline-flex h-10 w-10 items-center justify-center"
              aria-label="Support Studily"
            >
              <GreenHeart size={22} glow />
            </Link>
          </div>

          <div className="flex items-center gap-0.5">
            {user && (
              <ClientOnly>
                <CoinBalance />
                <NotificationBell open={notifOpen} onToggle={() => setNotifOpen((o) => !o)} />
              </ClientOnly>
            )}
            <NavLink
              to="/settings"
              className="rounded-lg p-2 text-fg-2 transition-colors hover:bg-surface-hi"
              aria-label="Settings"
            >
              <Settings size={16} strokeWidth={1.8} />
            </NavLink>

            {user ? (
              <>
                <NavLink
                  to="/profile"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] text-fg-2 transition-colors hover:bg-surface-hi"
                >
                  <Avatar name={user.name} username={user.username} avatarUrl={user.avatarUrl} flair={user.flair} size={20} className="text-[10px]" />
                  <span className="hidden max-w-[80px] truncate min-[420px]:inline">@{user.username}</span>
                </NavLink>

                <button
                  onClick={handleLogout}
                  className="rounded-lg p-2 text-fg-2 transition-colors hover:bg-surface-hi"
                  aria-label="Sign out"
                >
                  <LogOut size={16} strokeWidth={1.8} />
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] text-fg-2 transition-colors hover:bg-surface-hi"
              >
                <LogIn size={16} strokeWidth={1.8} />
                Log in
              </Link>
            )}
          </div>
        </header>

        {user && notifOpen && !desktop && (
          <ClientOnly>
            <div className="relative z-50 shrink-0">
              <NotificationPanel variant="dropdown" onClose={closeNotifs} />
            </div>
          </ClientOnly>
        )}

        <ClientOnly>
          <SessionDock placement="bar" />
          <Banners />
          <SocialWhatsNew />
          <ProgressWhatsNew />
          <StudilyBotWhatsNew />
          <StartSessionHost />
          <SurveyPrompt />
          <InstallPrompt />
        </ClientOnly>

        <div className="relative flex min-h-0 flex-1 flex-col">
        <main className="flex-1 overflow-y-auto overscroll-contain">
          <div
            ref={outletRef}
            className={`mx-auto flex min-h-full ${
              pathname === "/study"
                ? "max-w-[96rem] xl:pb-16"
                : pathname === "/dashboard" || pathname === "/calendar" || /^\/courses\/\d+$/.test(pathname)
                  ? "max-w-5xl xl:max-w-[96rem] xl:pb-16"
                  : "max-w-5xl"
            } flex-col px-4 pt-6 md:px-10 md:pt-8 md:pb-24 ${
              typing ? "pb-0" : "pb-24"
            }`}
          >
            <Outlet />
          </div>
        </main>
        <ClientOnly>
          <SidebarPeek variant="footer" hidden={typing} />
        </ClientOnly>
        </div>

        <MobileFooter
          nav={NAV}
          subLinks={SUB_LINKS}
          dots={NAV_DOTS}
          dotLabels={NAV_DOT_LABELS}
          hidden={typing}
          onCopyrightTap={handleDebugTap}
        />
      </div>
      {user && notifOpen && desktop && (
        <ClientOnly>
          <NotificationPanel variant="flyout" onClose={closeNotifs} />
        </ClientOnly>
      )}
      <ClientOnly>
        {debug && <ViewportDebug />}
        <ProgressHost />
        <SessionChime />
        <SessionHost />
        <WelcomeTour />
      </ClientOnly>
    </div>
  );
}
