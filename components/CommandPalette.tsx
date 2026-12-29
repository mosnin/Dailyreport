"use client";
import { hasOpenModal } from "@/hooks/useWorkspaceDialog";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CommandPalette as Palette } from "@cloudflare/kumo/components/command-palette";
import { DialogTitle } from "@/components/ui/dialog";
import { Pressable } from "@/components/ui/button";
import { LayoutGrid, Library, Search, X } from "@/components/icons";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useFind } from "@/hooks/useFind";
import { kindIcon, kindLabel } from "@/components/workspace/find";
import { format, parseISO } from "date-fns";
import { useLearningFields } from "@/hooks/useLearningFields";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { LEARNING, NAV, UTILITIES, type NavItem } from "@/lib/nav";

type Result = NavItem & { group: string; preview?:string };
const destinations: Result[] = [
  ...NAV.flatMap(s => s.items.map(i => ({ ...i, group: s.label }))),
  ...LEARNING.flatMap(s => s.items.filter(i => i.href.startsWith("/learn")).map(i => ({ ...i, group:"Applied IQ" }))),
  ...UTILITIES.map(i => ({ ...i, group:"Reports" })),
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const { account, convexUserId } = useConvexUser();
  const { response, pending } = useFind(open && query.trim().length >= 2 ? account?.id : undefined, query, 360);
  const fields = useLearningFields(open ? account?.id : undefined);
  const overview = useQuery(
    api.trackers.getOverview,
    open && convexUserId ? { userId: convexUserId } : "skip",
  );
  const results = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/);
    const items: Result[] = [
      ...destinations,
      ...(overview?.trackers || []).map(t => ({ label:t.name, href:"/trackers/" + t._id, group:"Tracker", icon:LayoutGrid })),
      ...(fields || []).map(f => ({ label:f.title, href:"/learn?field=" + encodeURIComponent(f.id) + "#pages",
        group:"Curriculum", keywords:"learn applied iq", icon:Library })),
    ];
    const options = items.filter(i => {
      const text = [i.group,i.label,i.keywords,i.href].join(" ").toLowerCase();
      return terms.every(t => text.includes(t));
    }).sort((a,b) => Number(b.label.toLowerCase().startsWith(terms[0])) - Number(a.label.toLowerCase().startsWith(terms[0])));
    const used = new Set(options.map(o=>o.href));
    for (const hit of response?.hits || []) {
      if (used.has(hit.href)) continue;
      used.add(hit.href);
      const when = hit.date ? format(parseISO(hit.date),"MMM d, yyyy") : "";
      const label = hit.kind==="daily" ? when : hit.kind==="weekly" ? "Week of "+when : hit.title;
      options.push({href:hit.href,label,icon:kindIcon[hit.kind],group:kindLabel[hit.kind],preview:hit.preview});
      if (options.length >= 28) break;
    }
    if (response && (response.total>options.length || !response.learning || !response.records) && !used.has("/search")) {
      options.push({href:"/search",label:"Search workspace",icon:Search,group:"Filters"});
    }
    return options;
  }, [overview, fields, query, response]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!open && hasOpenModal()) return;
        e.preventDefault();
        setOpen(v => !v);
      }
    }
    function search() { setOpen(true); }
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command-palette", search);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-palette", search);
    };
  }, [open]);

  function go(item: Result, newTab = false) {
    setOpen(false);
    if (newTab) { window.open(item.href, "_blank", "noopener,noreferrer"); return; }
    if (location.pathname === "/learn" && item.href.startsWith("/learn")) {
      history.pushState(null, "", item.href);
      window.dispatchEvent(new Event("rq:navigate"));
      window.dispatchEvent(new Event("rq:section"));
      return;
    }
    router.push(item.href);
  }

  return (
    <Palette.Root<Result> open={open} onOpenChange={setOpen} items={results}
      onOpenChangeComplete={active => { if (!active) setQuery(""); }}
      value={query} onValueChange={setQuery} itemToStringValue={item => item.label}>
      <DialogTitle className="sr-only">Search Reports and Applied IQ</DialogTitle>
      <Palette.Input maxLength={160} autoComplete="off" placeholder="Search your workspace" aria-label="Search your workspace"
        onKeyDown={event => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          const highlighted = list.current?.querySelector<HTMLElement>("[data-highlighted]");
          const target = results[Number(highlighted?.querySelector("[data-index]")?.getAttribute("data-index")) || 0];
          if (target) go(target, event.metaKey || event.ctrlKey);
        }}
        leading={<Search />} trailing={<Pressable className="rq-palette-x" aria-label="Close search" onClick={() => setOpen(false)}><X /></Pressable>} />
      <Palette.List className="rq-palette" ref={list}>
        {results.map((item,index) => (
          <Palette.Item key={item.href} value={item} className="rq-choice" onClick={() => go(item)}>
            <item.icon /><span data-index={index} className="min-w-0"><span className="block truncate">{item.label}</span>
              {item.preview && <span className="block truncate text-xs text-muted-foreground">{item.preview}</span>}</span><small>{item.group}</small>
          </Palette.Item>
        ))}
        <Palette.Empty>{pending ? "Searching…" : response === null ? "We couldn’t search your entries. Try again." :
          response && (!response.learning || !response.records) ? "Some sources are unavailable. Try again in a moment." : "No matches. Try fewer words."}</Palette.Empty>
      </Palette.List>
    </Palette.Root>
  );
}
