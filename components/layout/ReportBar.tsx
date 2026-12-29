"use client";

import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { settle } from "@/lib/motion";
import { LinkStatus, Selection } from "@/components/ui/motion";
import { PageTransition } from "./PageTransition";
import { useId, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider, useSidebar,
} from "@cloudflare/kumo/components/sidebar";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { Pressable } from "@/components/ui/button";
import { ReportsMark } from "@/components/ReportsMark";
import { signOut } from "@/lib/auth-client";
import {
  Search, BookOpen, NotebookPen, X, Menu, ChevronDown, ChevronRight, PanelClose, PanelOpen,
  LogOut, ShieldCheck, ArrowRight, CalendarDays, PenLine, SlidersHorizontal,
} from "@/components/icons";
import { NAV, LEARNING, EXAMPLE, UTILITIES, ACCOUNT_LINKS, BOTTOM_TABS, LEARN_TABS, mobileLocation, type NavItem, type NavSection } from "@/lib/nav";
import { useConvexUser } from "@/hooks/useConvexUser";

type FrameProps = {
  children: ReactNode;
  preview?: boolean;
  learning?: boolean;
  name?: string;
  admin?: boolean;
};

export function ReportBar({ children }: Pick<FrameProps, "children">) {
  const learning = usePathname() === "/learn";
  const { convexUser, account } = useConvexUser();
  return <AppFrame name={convexUser?.name || account?.name} admin={convexUser?.role === "admin"} learning={learning}>
    {learning ? children : (
      <main className="rq-page">
        <div className="rq-width">{children}</div>
      </main>
    )}
  </AppFrame>;
}

export function ExampleBar({ children, learning }: FrameProps) {
  return <AppFrame preview learning={learning}>{children}</AppFrame>;
}

function AppFrame(props: FrameProps) {
  const still = useMotionOff();
  return (
    <SidebarProvider className="rq-shell" defaultWidth={238} minWidth={216}
      mobileBreakpoint={901} collapsible="icon" peekable={false} animationDuration={still ? 0 : settle.duration * 1000}>
      <Frame {...props} />
    </SidebarProvider>
  );
}

function navHere(path: string, href: string) {
  return path === href || (href === "/trackers" && path.startsWith("/trackers/"));
}

function WorkspaceLink({ item, active, title, close, indicator, className }: {
  item: NavItem; active?: "page" | "location"; title?: string; close?: () => void;
  indicator?: ReactNode; className: string;
}) {
  const { href, label, icon: Icon } = item;
  const props = {
    href, title, onClick: close,
    "aria-current": active, "aria-label": label, className,
    children: <>{indicator}<Icon /><span>{label}</span>{!href.includes("#") && <LinkStatus />}</>,
  };
  // The library, graph and study queue share one document and back stack.
  return href.includes("#") ? <a {...props} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    close?.();
    const url = new URL(href, location.href);
    if (url.pathname !== location.pathname || !["/learn", "/explore", "/explore/learn"].includes(url.pathname)) return;
    event.preventDefault();
    if (url.hash === "#graph" || url.hash === "#table" || url.hash === "#pages") {
      const field = new URL(location.href).searchParams.get("field");
      if (field) url.searchParams.set("field", field);
    }
    if (url.href !== location.href) history.pushState(null, "", url);
    window.dispatchEvent(new Event("rq:navigate"));
    window.dispatchEvent(new Event("rq:section"));
  }} /> : <Link {...props} prefetch={false} />;
}

function SideItem({ item, current, small, close }: {
  item: NavItem; current: string; small: boolean; close: () => void;
}) {
  return <WorkspaceLink item={item} close={close} title={small ? item.label : undefined}
    active={navHere(current, item.href) ? "page" : undefined} className="rq-destination" />;
}

function MobileTabs({ current, learning }: { current: string; learning?: boolean }) {
  const group = useId();
  const bar = useRef<HTMLElement>(null);
  const selected = mobileLocation(current);
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = bar.current?.parentElement;
    if (!viewport || !root) return;
    // Mobile Safari can shrink just the visual viewport while typing.
    // Keep hardware keyboards, pinch zoom and ordinary toolbar changes alone.
    const fit = () => {
      const editor = document.activeElement?.matches(
        'input:not([type=checkbox],[type=radio],[type=range],[type=button]), textarea, [contenteditable=true]',
      );
      root.toggleAttribute("data-keyboard", !!editor && viewport.scale <= 1.05 &&
        document.documentElement.clientHeight - viewport.height > 110);
    };
    fit();
    viewport.addEventListener("resize", fit);
    document.addEventListener("focusin", fit);
    document.addEventListener("focusout", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      document.removeEventListener("focusin", fit);
      document.removeEventListener("focusout", fit);
      root.removeAttribute("data-keyboard");
    };
  }, []);
  return (
    <nav className="rq-tabs" aria-label={learning ? "Applied IQ tabs" : "Reports tabs"} ref={bar}>
      {(learning ? LEARN_TABS : BOTTOM_TABS).map(item => {
        const active = selected === item.href;
        return <WorkspaceLink key={item.href} item={item} className="rq-tab"
          active={active ? current === item.href ? "page" : "location" : undefined}
          indicator={active ? <Selection group={group} /> : undefined} />;
      })}
    </nav>
  );
}

function Section({ section, current, small, close }: {
  section: NavSection; current: string; small: boolean; close: () => void;
}) {
  const { items, label, collapsible } = section;
  const here = items.some(item => navHere(current, item.href));
  const links = items.map(item => <SideItem key={item.href} item={item} current={current} small={small} close={close} />);
  if (!collapsible || small) return <div className="rq-nav-group">
    <p className="rq-group-title">{label}</p>{links}
  </div>;
  return <Collapsible.Root className="rq-fold" key={String(here)} defaultOpen={here}>
    <Collapsible.Trigger className="rq-group-title">{label}<ChevronDown size={15} /></Collapsible.Trigger>
    <Collapsible.Panel className="rq-nav-group">{links}</Collapsible.Panel>
  </Collapsible.Root>;
}

function WorkspaceSwitch({ preview, learning, small, close }: Omit<FrameProps, "children"> & {
  small?: boolean; close?: () => void;
}) {
  const group = useId();
  return (
    <nav className="rq-switch" aria-label="Switch workspace">
      <Link href={preview ? "/explore/report" : "/today"} aria-current={!learning ? "page" : undefined}
        prefetch={false} onClick={close} aria-label="Reports" title={small ? "Reports" : undefined}>
        {!learning && <Selection group={group} />}<NotebookPen size={16} /><span>Reports</span><LinkStatus />
      </Link>
      <Link href={preview ? "/explore" : "/learn"} aria-current={learning ? "page" : undefined}
        prefetch={false} onClick={close} aria-label="Applied IQ" title={small ? "Applied IQ" : undefined}>
        {learning && <Selection group={group} />}<BookOpen size={16} /><span>Applied IQ</span><LinkStatus />
      </Link>
    </nav>
  );
}

function Frame({ children, name, admin, preview, learning }: FrameProps) {
  const path = usePathname();
  const { open, setOpen, toggleSidebar, isMobile, openMobile, setOpenMobile } = useSidebar();
  const small = !isMobile && !open;
  const [section, setSection] = useState("");
  const [leaving, setLeaving] = useState(false);
  const close = () => { if (isMobile) setOpenMobile(false); };
  const search = () => {
    close();
    window.dispatchEvent(new Event(preview && learning ? "rq:find-topic" : "open-command-palette"));
  };
  const toggle = () => {
    if (!isMobile) {
      try { localStorage.setItem("reports:sidebar", open ? "rail" : "open"); } catch {}
    }
    toggleSidebar();
  };
  useEffect(() => {
    try { if (localStorage.getItem("reports:sidebar") === "rail") setOpen(false); } catch {}
  }, [setOpen]);
  useEffect(() => {
    const update = () => {
      const url = new URL(location.href);
      const { searchParams } = url;
      const hash = url.hash.slice(1);
      const view = hash === "tree" || hash === "mermaid" ? "pages" : hash === "mastery" ? "graph" : hash;
      if (url.pathname !== "/learn" || view) return setSection(view);
      setSection(searchParams.has("layout") ? "graph" :
        searchParams.has("topic") || searchParams.has("field") ? "pages" : "");
    };
    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    window.addEventListener("rq:section", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
      window.removeEventListener("rq:section", update);
    };
  }, [path]);
  const current = learning ? "/learn#" + (section || (preview ? "graph" : "curricula")) :
    preview ? "/explore/report#" + (section || "example-report") : path;
  const groups = learning ? LEARNING : preview ? EXAMPLE : NAV;
  const title = [...groups.flatMap(g => g.items), ...UTILITIES].find(i => navHere(current, i.href))?.label ||
    (path === "/admin" ? "Administration" : "Reports");
  // Name the location for the tab and the route announcer without putting
  // report text, tracker names or private lesson titles into browser history.
  const product = learning ? "Applied IQ" : "Reports";
  const tabTitle = title === "Reports" ? product : title + " · " + product;
  const sideSections = learning && preview ? LEARNING.map(group => ({ ...group,
    items: group.items.filter(i => i.href.startsWith("/learn#")).map(i => ({ ...i, href: i.href.replace("/learn", path) }))
  })) : groups;
  const navProps = { current: learning && preview ? current.replace("/learn", path) : current, small, close };
  const label = isMobile ? "Close navigation" : open ? "Collapse sidebar" : "Expand sidebar";
  const account = name || "Account";
  const menu = useRef<HTMLElement>(null);
  // Keep the selected page in view on short displays and after a deep link.
  // Scroll the navigation viewport alone so the document keeps its position.
  useEffect(() => {
    if (isMobile && !openMobile) return;
    const viewport = menu.current?.closest<HTMLElement>('[data-sidebar="viewport"]');
    if (!viewport) return;
    const reveal = () => {
      const selected = menu.current?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!selected) return;
      const bounds = viewport.getBoundingClientRect();
      const link = selected.getBoundingClientRect();
      const dy = link.top < bounds.top ? link.top - bounds.top - 8 :
        link.bottom > bounds.bottom ? link.bottom - bounds.bottom + 8 : 0;
      if (dy) viewport.scrollTop += dy;
    };
    // Also covers rotating a phone, resizing a window or changing text size.
    const observer = new ResizeObserver(reveal);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [current, isMobile, openMobile, small]);

  return (
    <>
      {!preview && <title>{tabTitle}</title>}
      <a className="rq-skip" href="#workspace-content" onClick={(e) => { e.preventDefault(); document.getElementById("workspace-content")?.focus(); }}>Skip to content</a>
      <Sidebar className="rq-side" contentClassName="rq-side-inner" fullScreenOnMobile={false}>
        <SidebarHeader className="rq-side-top">
          <div className="rq-brand-line">
            {!small && <Link className="rq-brand" href={preview ? "/" : "/today"} onClick={close}>
              <ReportsMark size={24} /> reports
            </Link>}
            {preview && !small && <span className="rq-sample">Sample</span>}
            <Pressable type="button" className="rq-icon" aria-label={label} title={label} onClick={toggle}>
              {isMobile ? <X /> : small ? <PanelOpen /> : <PanelClose />}
            </Pressable>
          </div>
          {!isMobile && <WorkspaceSwitch {...{ preview, learning, small, close }} />}
          {(!preview || learning) && (
            <Pressable type="button" aria-label="Search workspace" aria-keyshortcuts="Meta+K Control+K" title="Search workspace" className="rq-search" onClick={search}>
              <Search /><span>Search</span><kbd aria-hidden="true" />
            </Pressable>
          )}
        </SidebarHeader>
        <SidebarContent className="rq-side-body">
          <nav ref={menu} className="rq-destinations" aria-label={learning ? "Applied IQ navigation" : "Reports navigation"}>
            {sideSections.map(group => <Section key={group.label} section={group} {...navProps} />)}
            {admin && <SideItem {...navProps} item={{ href: "/admin", label: "Administration", icon: ShieldCheck }} />}
          </nav>
        </SidebarContent>
        <SidebarFooter className="rq-side-foot">
          {preview ? <Link className="rq-destination" href="/sign-in" aria-label="Sign in">
            <ArrowRight /><span>Sign in</span></Link> : <>
            {ACCOUNT_LINKS.map(item => <SideItem key={item.href} item={item} {...navProps} />)}
            {small ? <Pressable type="button" className="rq-destination" title="Sign out" aria-label="Sign out"
              disabled={leaving} onClick={async () => { setLeaving(true); if (!await signOut()) setLeaving(false); }}>
              <LogOut />
            </Pressable> : <div className="rq-profile">
              <Link href="/settings" prefetch={false} onClick={close}>
                <i aria-hidden="true">{account.trim().slice(0, 1).toUpperCase()}</i><span>{account}</span>
              </Link>
              <Pressable type="button" aria-label="Sign out" title="Sign out" className="rq-icon" disabled={leaving}
                onClick={async () => { setLeaving(true); if (!await signOut()) setLeaving(false); }}><LogOut /></Pressable>
            </div>}
          </>}
        </SidebarFooter>
      </Sidebar>
      <div className={"rq-main" + (learning ? " rq-iq" : " reportsApp")} inert={isMobile && openMobile}>
        <header className="rq-mobile">
          <Pressable className="rq-icon" aria-label="Open navigation" aria-expanded={openMobile} onClick={toggle}><Menu size={20} /></Pressable>
          <WorkspaceSwitch preview={preview} learning={learning} />
          {preview && !learning ? <Link className="rq-icon" href="/sign-in" aria-label="Sign in"><ArrowRight /></Link> :
            <Pressable className="rq-icon" aria-label="Search workspace" onClick={search}><Search size={19} /></Pressable>}
        </header>
        {!learning && <header className="rq-path">
          <div><span>Reports</span><ChevronRight size={14} /><strong>{title}</strong></div>
          {!preview && <div className="rq-utilities">
            {path !== "/calendar" && <Link href="/calendar" prefetch={false} aria-label="Open calendar" title="Calendar"><CalendarDays /></Link>}
            {path !== "/reports/daily" && <Link href="/reports/daily" prefetch={false} title="Write a report" aria-label="Write a report"><PenLine /></Link>}
            {path === "/today" && <a href="#customize" aria-label="Customize workspace" title="Customize workspace"><SlidersHorizontal /></a>}
          </div>}
        </header>}
        <PageTransition current={current}>{children}</PageTransition>
        {!preview && <MobileTabs current={current} learning={learning} />}
      </div>
    </>
  );
}
