import { Link, NavLink, useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { isAt } from "../lib/paths";

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; also?: string[] };
type SubLink = { label: string; to: string };

export default function MobileFooter({
  nav,
  subLinks,
  dots,
  dotLabels,
  hidden,
  onCopyrightTap,
}: {
  nav: NavItem[];
  subLinks: SubLink[];
  dots: Record<string, boolean>;
  dotLabels: Record<string, string>;
  hidden: boolean;
  onCopyrightTap: () => void;
}) {
  const { pathname } = useLocation();
  if (hidden) return null;

  const activeIndex = nav.findIndex(({ to, end, also = [] }) =>
    end ? pathname === to : isAt(pathname, [to, ...also]),
  );

  return (
    <footer
      className="md:hidden shrink-0"
      style={{
        background: "var(--glass-bg)",
        backdropFilter: "blur(var(--glass-blur)) saturate(1.6)",
        WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(1.6)",
        borderTop: "1px solid var(--glass-brd)",
        boxShadow: "0 -1px 0 var(--edge-hi) inset",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <nav className="relative grid grid-cols-6">
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="nav-ind pointer-events-none absolute left-0 top-0 h-[2px] rounded-full bg-accent"
            style={{
              width: `${100 / nav.length}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        )}
        {nav.map(({ to, label, icon: Icon, end, also }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-tour={to === "/study" ? "nav-study" : undefined}
            className={({ isActive }) =>
              [
                "press flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors",
                isActive || isAt(pathname, also) ? "text-accent" : "text-fg-3",
              ].join(" ")
            }
          >
            <span className="relative inline-flex">
              <Icon size={20} strokeWidth={1.8} />
              {dots[to] && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red" />
              )}
            </span>
            <span>
              {label}
              {dots[to] && <span className="sr-only">, {dotLabels[to]}</span>}
            </span>
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-2 text-center" style={{ borderTop: "1px solid var(--line)" }}>
        <div className="flex items-center justify-center gap-4">
          {subLinks.map(({ label, to }) => (
            <Link key={to} to={to} className="text-[11px] text-fg-3 transition-colors hover:text-fg">
              {label}
            </Link>
          ))}
        </div>
        <div className="mt-2 text-[10px] text-fg-3" onClick={onCopyrightTap} suppressHydrationWarning>
          © {new Date().getFullYear()} Ryan Nave
        </div>
      </div>
    </footer>
  );
}
