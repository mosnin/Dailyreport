"use client";
import { useEffect, useRef, useState } from "react";
import { ReportsMark } from "@/components/ReportsMark";
import { signOut } from "@/lib/auth-client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@/lib/report-hooks";
import {
  Network,
  Menu,
  X,
  CalendarDays,
  Search,
  Settings2,
  LogOut,
  NotebookPen,
  BookOpenText,
  ListChecks,
  LayoutGrid,
  ChartNoAxesCombined,
  Clock3,
  Heart,
  Folder,
  ShieldAlert,
  ArrowUpRight,
} from "lucide-react";
import { NAV } from "@/lib/nav";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";

export function ReportBar() {
  const { convexUserId, convexUser } = useConvexUser();
  const data = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  return (
    <Bar
      admin={convexUser?.role === "admin"}
      trackers={data?.trackers}
      signOut={() => void signOut()}
    />
  );
}
export function ExampleBar() {
  return <Bar preview />;
}

function Bar({
  admin,
  trackers,
  signOut,
  preview = false,
}: {
  admin?: boolean;
  trackers?: Array<{ _id: string; name: string }>;
  signOut?: () => void;
  preview?: boolean;
}) {
  const [open, toggle] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const close = () => toggle(false);
  const graph = preview ? "/explore" : "/learn";
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        toggle(false);
        button.current?.focus();
      }
    }
    function outside(e: PointerEvent) {
      if (!bar.current?.contains(e.target as Node)) toggle(false);
    }
    if (open) {
      window.addEventListener("keydown", key);
      window.addEventListener("pointerdown", outside);
    }
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  const entries = NAV[0].items.filter((n) => ["/today", "/reports/daily", "/trackers"].includes(n.href));
  const extra = [
    { href: "/reports/weekly", label: "Weekly report", icon: Clock3 },
    { href: "/reports/health", label: "Health report", icon: Heart },
    { href: "/reports/projects", label: "Project report", icon: Folder },
    { href: "/insights", label: "Insights", icon: ChartNoAxesCombined },
    { href: "/patterns", label: "Patterns", icon: BookOpenText },
  ];
  return (
    <header className="reportBar" ref={bar}>
      <div className="reportBrand">
        <button aria-label="Workspace menu" ref={button} aria-expanded={open} onClick={() => toggle(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <a href={preview ? "/" : "/today"}><ReportsMark size={22} />Reports</a>
        {preview && <small>Sample</small>}
      </div>
      <nav aria-label="Reports">
        {preview ? (
          <>
            <a href="#example-report">
              <NotebookPen />
              Daily report
            </a>
            <a href="#trackers">
              <ListChecks />
              Trackers
            </a>
            <a href="#builder">
              <LayoutGrid />
              Builder
            </a>
          </>
        ) : (
          entries.map(({ href, icon: Icon, label }) => (
            <Link prefetch={false} href={href} onClick={close} key={href} aria-current={path === href ? "page" : undefined}>
              <Icon />
              {label}
            </Link>
          ))
        )}
      </nav>
      <div className="reportActions">
        <a href={graph} aria-label="Knowledge graph">
          <Network />
          Graph
        </a>
        {preview ? (
          <Link prefetch={false} href="/sign-in?redirect_url=%2Freports%2Fdaily">
            Sign in
          </Link>
        ) : (
          <>
            <button
              type="button"
              title="Search"
              aria-label="Search Reports and Learn"
              onClick={() => {
                close();
                window.dispatchEvent(new CustomEvent("open-command-palette"));
              }}
            >
              <Search />
            </button>
            <Link prefetch={false} href="/calendar" title="Calendar" aria-label="Calendar" onClick={close}>
              <CalendarDays />
            </Link>
            <Link prefetch={false} href="/settings" title="Settings" aria-label="Settings" onClick={close}>
              <Settings2 />
            </Link>
          </>
        )}
      </div>
      {open && (
        <nav className="reportIndex" aria-label="All destinations" onClick={close}>
          <small>Applied IQ</small>
          <a href={graph}>
            <Network />
            Knowledge graph
          </a>
          <a href={graph + "#pages"}>
            <BookOpenText />
            Curriculum pages
          </a>
          <a href={graph + "#analytics"}>
            <ChartNoAxesCombined />
            Curriculum analytics
          </a>
          {preview ? (
            <>
              <small>Daily Report</small>
              <a href="#example-report">Report editor</a>
              <a href="#builder">Tracker builder</a>
              <a href="#example-rituals">Rituals</a>
              <Link prefetch={false} href="/sign-up">
                Create account
              </Link>
            </>
          ) : (
            <>
              {[NAV[0], { label: "Reports", items: extra }, ...NAV.slice(1)].map((group) => (
                <div key={group.label}>
                  <small>{group.label}</small>
                  {group.items.map(({ href, label, icon: Icon }) => (
                    <Link prefetch={false} aria-current={path === href ? "page" : undefined} key={href} href={href}>
                      <Icon />
                      {label}
                    </Link>
                  ))}
                </div>
              ))}
              {!!trackers?.length && <small>Your trackers</small>}
              {trackers?.map((t) => (
                <Link prefetch={false} key={t._id} href={"/trackers/" + t._id}>
                  <ArrowUpRight />
                  {t.name}
                </Link>
              ))}
              <small>Account</small>
              {admin && (
                <Link prefetch={false} href="/admin">
                  <ShieldAlert />
                  Admin
                </Link>
              )}
              <Link prefetch={false} href="/settings">
                <Settings2 />
                Settings
              </Link>
              <button onClick={signOut}>
                <LogOut />
                Sign out
              </button>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
