"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { ModalPanel } from "@/components/ui/dialog";
import { Input, Picker } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState, useRef, useSyncExternalStore, type ReactNode } from "react";
import { LineSparkline, BarSparkline } from "@/components/charts/sparkline";
import { BentoCard } from "@/components/bento/BentoCard";
import { useWorkspaceDialog } from "@/hooks/useWorkspaceDialog";
import { setStillMotion, useStillSetting } from "@/hooks/useInterfaceMotion";
import {
  boardItems,
  defaults,
  individuallySelectable,
  validOptions,
  type Item,
  type Options,
} from "@/lib/desk";
import { Segments } from "@/components/ui/segments";
import { format, parseISO } from "date-fns";
import { Overview } from "./Overview";
import { MapPlot } from "./Map";
import { SlidersHorizontal, X, ArrowUp, ArrowDown, LayoutGrid, Network, ListChecks, ArrowUpRight } from "@/components/icons";

export type { Item } from "@/lib/desk";
import type { Progress } from "@/lib/progress";

export type DeskProps = {
  progress?: Progress | null;
  name: string;
  storage: string;
  items: Item[];
  date: string;
  reportDone: boolean;
  streak: number;
  credit: number | null;
  children?: ReactNode;
  demo?: boolean;
};
function reportCount(item: Item) {
  const count = item.samples.filter(s => s !== null).length;
  return count + (count === 1 ? " report" : " reports") + " in the last 7 days";
}
function Spark({ item }: { item: Item }) {
  const common = { width: 100, height: 34, interactive: false, color: "var(--chart-1)" };
  if (item.group === "Report" && item.samples.length) {
    return <BarSparkline {...common} data={item.samples} dataKey={n => n === null ? 0 : 1}
      barGap={4} barRadius={2} yDomain={[0, 1]} accessibility={{ label: reportCount(item) }} />;
  }
  if (!item.samples.some(s => s !== null)) return null;
  return <LineSparkline {...common} data={item.samples} dataKey={n => n ?? NaN}
    strokeWidth={1.8} endDot yDomain={[0, 100]}
    accessibility={{ label: item.group === "Curriculum" ? "Mastered objectives" : "Recent scores" }} />;
}
function Editor({
  initial,
  change,
  close,
  items,
}: {
  initial: Options;
  change: (o: Options, still: boolean) => void;
  close: () => void;
  items: Item[];
}) {
  const [o, set] = useState(initial);
  const still = useStillSetting();
  const [pause, setPause] = useState(still);
  const choices = items.filter((t) => individuallySelectable(t) && !o.hidden.includes(t.group));
  const board = boardItems(items, o);
  function move(i: number, offset: number) {
    const order = [...o.order];
    order.splice(i + offset, 0, ...order.splice(i, 1));
    set({ ...o, order });
  }
  return (
    <ModalPanel className="quest-editor" title="Customize workspace" close={close}>
      <section>
        <div className="q-between">
          <h2>Customize workspace</h2>
          <Pressable onClick={close} aria-label="Close">
            <X size={18} />
          </Pressable>
        </div>
        <label>
          Default view
          <Picker value={o.view} onChange={(e) => set({ ...o, view: e.target.value })}>
            <option>Overview</option>
            <option>Graph</option>
            <option>List</option>
          </Picker>
        </label>
        <label>
          Start with
          <Picker
            value={board.some((i) => i.id === o.focus) ? o.focus : ""}
            onChange={(e) => set({ ...o, focus: e.target.value })}
          >
            <option value="">First visible item</option>
            {board.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Picker>
        </label>
        <h3>Sections</h3>
        {o.order.map((g, i) => (
          <div className="quest-setting" key={g}>
            <label>
              <Input
                type="checkbox"
                checked={!o.hidden.includes(g)}
                disabled={o.hidden.length === 3 && !o.hidden.includes(g)}
                onChange={(e) =>
                  set({ ...o, hidden: e.target.checked ? o.hidden.filter((k) => k !== g) : [...o.hidden, g] })
                }
              />
              {g === "Tracker" ? "Trackers" : g === "Curriculum" ? "Learning" : g}
            </label>
            <Pressable disabled={!i} onClick={() => move(i, -1)} aria-label={"Move " + g + " up"}>
              <ArrowUp size={15} />
            </Pressable>
            <Pressable
              disabled={i === o.order.length - 1}
              onClick={() => move(i, 1)}
              aria-label={"Move " + g + " down"}
            >
              <ArrowDown size={15} />
            </Pressable>
          </div>
        ))}
        {choices.length > 0 && (
          <details className="q-items">
            <DisclosureTitle>
              Visible items{" "}
              <span>
                {choices.filter((i) => !o.omitted.includes(i.id)).length} of {choices.length}
              </span>
            </DisclosureTitle>
            <p>Hidden items still count in your totals.</p>
            {choices.map((item) => (
              <label key={item.id}>
                <Input
                  type="checkbox"
                  aria-label={item.label + (item.group === "Tracker" ? " Tracker" : " Field")}
                  checked={!o.omitted.includes(item.id)}
                  onChange={(e) =>
                    set({
                      ...o,
                      omitted: e.target.checked
                        ? o.omitted.filter((id) => id !== item.id)
                        : [...o.omitted, item.id],
                    })
                  }
                />
                <span>{item.label}</span>
                <small>{item.group === "Tracker" ? "Tracker" : "Field"}</small>
              </label>
            ))}
          </details>
        )}
        <label>
          <Input type="checkbox" checked={o.dense} onChange={(e) => set({ ...o, dense: e.target.checked })} />
          Compact rows
        </label>
        <label>
          <Input
            type="checkbox"
            checked={o.insights}
            onChange={(e) => set({ ...o, insights: e.target.checked })}
          />
          Show the morning brief and insights
        </label>
        <label>
          <Input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} />
          Reduce motion
        </label>
        {!board.length && <p role="status">Keep at least one item visible on Today.</p>}
        <footer className="q-between">
          <Pressable
            onClick={() => {
              set(defaults);
              setPause(false);
            }}
          >
            Reset
          </Pressable>
          <Pressable className="q-action" disabled={!board.length} onClick={() => change(o, pause)}>
            Save layout
          </Pressable>
        </footer>
      </section>
    </ModalPanel>
  );
}

function subscribeLayout(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}
function useLayout(storage: string) {
  const raw = useSyncExternalStore(
    subscribeLayout,
    () => {
      try {
        return localStorage.getItem(storage);
      } catch {
        return null;
      }
    },
    () => null,
  );
  try {
    return raw ? validOptions(JSON.parse(raw)) : defaults;
  } catch {
    return defaults;
  }
}

export function Workspace({
  storage,
  items,
  date,
  reportDone,
  streak,
  credit,
  progress,
  children,
  demo = false,
}: DeskProps) {
  const key = "reports-quest:layout:v1:" + storage;
  const existing = useLayout(key);
  const [choice, setOpts] = useState<Options>();
  const opts = choice ?? existing;
  const [selection, select] = useState<string>();
  const details = useRef<HTMLDivElement>(null);
  const [mode, setView] = useState<string>();
  const view = mode ?? opts.view;
  const active = selection ?? opts.focus;
  const [edit, openEditor] = useWorkspaceDialog("#customize", !demo);
  const [page, turn] = useState(0);
  const [saved, save] = useState(true);
  const [filter, filterBy] = useState("All");
  function update(next: Options, still: boolean) {
    const persisted = setStillMotion(still);
    next = validOptions(next);
    if (items.some((i) => i.id === next.focus && next.hidden.includes(i.group))) next.focus = "";
    try {
      localStorage.setItem(key, JSON.stringify(next));
      save(persisted);
    } catch {
      save(false);
    }
    setOpts(next);
    setView(next.view);
    select(next.focus);
    turn(0);
    filterBy("All");
    openEditor(false);
  }
  const categories = opts.order.filter((g) => !opts.hidden.includes(g));
  const visible = boardItems(items, opts);
  const filters = categories.filter((g) => visible.some((t) => t.group === g));
  const currentFilter = filters.includes(filter) ? filter : "All";
  const scope = currentFilter === "All" ? visible : visible.filter((t) => t.group === currentFilter);
  const pages = Math.max(Math.ceil(scope.length / 7), 1);
  const activeIndex = scope.findIndex((t) => t.id === active);
  const at = activeIndex < 0 ? Math.min(page, pages - 1) : Math.floor(activeIndex / 7);
  const plotted = scope.slice(at * 7, at * 7 + 7);
  const rows = view === "Graph" ? plotted : scope;
  const selected = rows.find((i) => i.id === active) || rows[0];
  const trackers = items.filter((t) => t.group === "Tracker");
  const done = trackers.filter((t) => t.status === "Logged").length;
  const due = trackers.filter((t) => t.status === "Due" || t.status === "Logged").length;
  const learning = items.filter((t) => t.group === "Curriculum" && t.id.startsWith("field-"));
  const fieldCount =
    learning.length === 1 ? "1 field" : learning.length ? learning.length + " fields" : "Open library";
  function choose(id: string) {
    select(id);
    // Stacked layouts have a single detail card below the list or graph.
    if (window.matchMedia("(max-width: 850px), (min-width: 1024px) and (max-width: 1199px)").matches) {
      requestAnimationFrame(() => details.current?.scrollIntoView({ block: "nearest" }));
    }
  }
  return (
    <div className={"quest " + (opts.dense ? "dense" : "")} data-view={view}>
      <header className="q-between">
        <div>
          <div className="q-label">{format(parseISO(date), "EEEE, MMMM d")}</div>
          <h1>Today</h1>
        </div>
        <div className="q-actions">
          <Pressable className="q-layout" onClick={() => openEditor(true)} aria-label="Customize workspace">
            <SlidersHorizontal size={15} />
            <span>Customize</span>
          </Pressable>
          {view !== "Overview" && <a className="q-action" href={demo ? "#example-report" : "/reports/daily"}>
            {reportDone ? "Review report" : "Write report"}
          </a>}
        </div>
      </header>
      {!saved && <p role="status">This browser couldn’t save your layout. Changes last until you reload.</p>}
      <div className="rq-board-tools">
        <Segments label="Workspace view" value={view} options={[
          { value:"Overview", label:"Overview", icon:LayoutGrid },
          { value:"List", label:"List", icon:ListChecks },
          { value:"Graph", label:"Graph", icon:Network },
        ]} onChange={v => {
          setView(v);
          if (v === "Graph") turn(Math.max(0,Math.floor(scope.findIndex(t => t.id === active)/7)));
        }} />
        {!demo && <a className="rq-text-link" href="/reports/weekly">Weekly review<ArrowUpRight /></a>}
      </div>
      {view === "Overview" ? <Overview day={date} progress={progress} items={visible} areas={categories.filter(g => !items.some(i => i.group === g) || visible.some(i => i.group === g))} demo={demo} done={done}
        due={due} credit={credit} focus={active} streak={streak} reportDone={reportDone} /> : (
      <section className="q-overview">
        <BentoCard className="!p-0 q-map-card">
          <div className="q-between q-map-head">
            <Picker
              aria-label="Filter workspace"
              value={currentFilter}
              onChange={(e) => {
                filterBy(e.target.value);
                turn(0);
                select("");
              }}
            >
              <option value="All">All areas</option>
              {filters.map((g) => (
                <option key={g} value={g}>
                  {g === "Tracker" ? "Trackers" : g === "Curriculum" ? "Learning" : g}
                </option>
              ))}
            </Picker>
            <span className="q-label">{scope.length} {scope.length === 1 ? "item" : "items"}</span>
          </div>
          {rows.length ? (
            view === "Graph" ? (
              <MapPlot items={plotted} choose={choose} />
            ) : (
              <div className="quest-list">
                {rows.map((t) => (
                  <Pressable
                    className="q-between"
                    aria-pressed={selected?.id === t.id}
                    key={t.id}
                    onClick={() => choose(t.id)}
                  >
                    <div>
                      <small>{t.group}</small>
                      <strong>{t.label}</strong>
                    </div>
                    <div>
                      {t.samples.length > 0 && <Spark item={t} />}
                      <span>{t.score === null ? t.status : t.score + "%"}</span>
                    </div>
                  </Pressable>
                ))}
              </div>
            )
          ) : (
            <div className="q-blank">
              <p>No items in this view.</p>
              <Pressable
                onClick={() => {
                  filterBy("All");
                  openEditor(true);
                }}
              >
                Choose sections
              </Pressable>
            </div>
          )}
          {view === "Graph" && pages > 1 && (
            <div className="q-between q-caption">
              <Pressable disabled={at === 0} onClick={() => { turn(at - 1); select(""); }}>Previous</Pressable>
              <span>{at + 1} / {pages}</span>
              <Pressable disabled={at === pages - 1} onClick={() => { turn(at + 1); select(""); }}>Next</Pressable>
            </div>
          )}
        </BentoCard>
        <div className="q-right">
          {selected && (
            <BentoCard className="q-selected" delay={0.04}>
              <div ref={details} aria-live="polite">
                <div className="q-between">
                  <span className="q-label">{selected.group}</span>
                  <span className="q-status" style={{ color: selected.color }}>
                    {selected.status}
                  </span>
                </div>
                <h2>{selected.label}</h2>
                {selected.score !== null && (
                  <div className="q-between q-score">
                    <b>
                      {selected.score}
                      <small>%</small>
                    </b>
                    <Spark item={selected} />
                  </div>
                )}
                {selected.description && <p>{selected.description}</p>}
                {selected.group === "Report" && selected.samples.length > 0 && (
                  <div className="q-week">
                    <Spark item={selected} />
                    <span>
                      {reportCount(selected)}
                    </span>
                  </div>
                )}
                <a className="q-link" href={selected.href}>
                  {selected.action}
                </a>
              </div>
            </BentoCard>
          )}
          <BentoCard className="q-stats" delay={0.08}>
            <h3>At a glance</h3>
            <a href={demo ? "#score" : "/dashboard"}>
              <span>Life score</span>
              <b>{credit === null ? "No score" : credit + " / 850"}</b>
            </a>
            {categories.includes("Report") && (
              <a href={demo ? "#example-report" : "/calendar"}>
                <span>Report streak</span>
                <b>
                  {streak} {streak === 1 ? "day" : "days"}
                </b>
              </a>
            )}
            {categories.includes("Tracker") && (
              <a href={demo ? "#trackers" : "/log"}>
                <span>Trackers logged</span>
                <b>{due ? done + " / " + due : "None due"}</b>
              </a>
            )}
            {categories.includes("Curriculum") && (
              <a href={demo ? "/explore/learn" : "/learn"}>
                <span>Learning</span>
                <b>{fieldCount}</b>
              </a>
            )}
          </BentoCard>
        </div>
      </section>)}
      {(demo || (view !== "Overview" && categories.includes("Tracker"))) && trackers.length > 0 && (
        <section className={categories.includes("Tracker") ? undefined : "q-hidden-trackers"}>
          <BentoCard className="q-tracker-table" delay={0.1}>
            <div className="q-between" id="trackers">
              <h3>Trackers</h3>
              {demo ? (
                <span className="q-label">Past 7 days</span>
              ) : (
                <a className="q-link" href="/log">
                  Log today
                </a>
              )}
            </div>
            {trackers.map((t) => (
              <a
                key={t.id}
                className="q-tracker"
                id={"example-" + t.id}
                href={demo ? "#today" : t.href}
                onClick={() => {
                  if (demo) {
                    filterBy("All");
                    choose(t.id);
                  }
                }}
              >
                <strong>{t.label}</strong>
                <small>{t.status}</small>
                <span>
                  <Spark item={t} />
                </span>
                <b>{t.score === null ? "No score" : t.score + "%"}</b>
              </a>
            ))}
          </BentoCard>
        </section>
      )}
      {children && (
        <div
          className={
            "q-more " +
            (!opts.insights ? "q-no-insights " : "") +
            (!categories.includes("Practice") ? "q-no-practice " : "") +
            (!categories.includes("Tracker") ? "q-no-trackers " : "") +
            (!categories.includes("Report") ? "q-no-report" : "")
          }
        >
          {children}
        </div>
      )}
      {edit && <Editor initial={opts} change={update} close={() => openEditor(false)} items={items} />}
    </div>
  );
}
