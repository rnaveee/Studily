import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailWarning } from "lucide-react";
import { useAuth } from "../lib/auth";
import { rememberRoom } from "../lib/next";
import { welcomeTour } from "../lib/welcomeTour";

const REFRESH_GAP_MS = 3000;

export default function VerifyGate({ children }: { children: ReactNode }) {
  const { user, refresh } = useAuth();
  const { pathname } = useLocation();
  const locked = !!user && !user.emailVerified && !welcomeTour.active();

  const userId = user?.id;
  const refreshedAt = useRef(0);

  useEffect(() => {
    if (locked) rememberRoom(pathname, userId);
  }, [locked, pathname, userId]);

  useEffect(() => {
    if (!locked) return;
    const onFocus = () => {
      if (Date.now() - refreshedAt.current < REFRESH_GAP_MS) return;
      refreshedAt.current = Date.now();
      refresh().catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [locked, refresh]);

  if (!locked) return <>{children}</>;

  return (
    <div className="stagger-children">
      <div className="card mx-auto mt-8 max-w-md p-8 text-center">
        <span
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full"
          style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)" }}
        >
          <MailWarning size={20} className="text-accent" />
        </span>
        <h1 className="mt-4 text-[15px] font-semibold text-fg">Verify your email first</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-fg-3">
          Messaging and friends are locked until you confirm{" "}
          <span className="font-medium text-fg-2">{user.email}</span>. Planning features still work
          without it.
        </p>
        <Link to="/settings" className="btn btn-primary mt-5">
          Verify in Settings
        </Link>
      </div>
    </div>
  );
}
