"use client";

import { useEffect, useState, useRef, useSyncExternalStore, type ReactNode } from "react";
import { BentoCard } from "@/components/bento/BentoCard";
import { useWorkspaceDialog } from "@/hooks/useWorkspaceDialog";
import { setStillBackground, useStillBackground } from "@/hooks/useBackdropMotion";
import {
  boardItems,
  defaults,
  individuallySelectable,
  validOptions,
  type Item,
  type Options,
} from "@/lib/desk";
import { MapPlot } from "./Map";
import { SlidersHorizontal, X, ArrowUp, ArrowDown } from "lucide-react";

export type { Item } from "@/lib/desk";
export type DeskProps = {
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
function Spark({ item }: { item: Item }) {
  if (item.group === "Report" && item.samples.length) {
    const logged = item.samples.filter((s) => s !== null).length;
    return (
      <div className="q-report-history" aria-label={logged + " reports in the last 7 days"}>
        {item.samples.map((s, k) => (
          <span
            key={k}
            title={
              (k === 6 ? "Today" : 6 - k + (k === 5 ? " day ago" : " days ago")) +
              (s === null ? " · No report" : " · Submitted")
            }
            data-logged={s !== null}
          />
        ))}
      </div>
    );
  }
  if (!item.samples.some((s) => s !== null)) return null;
  const pts = item.samples.map((v, i) =>
    v === null ? null : [(i * 94) / Math.max(1, item.samples.length - 1) + 3, 30 - v * 0.27],
  );
  return (
    <svg
      viewBox="0 0 100 34"
      width="100"
      height="34"
      role="img"
      aria-label={item.group === "Curriculum" ? "Mastered objectives" : "Recent scores"}
    >
      {pts.map(
        (p, i) =>
          p && (
            <g key={i}>
              {pts[i - 1] && (
                <line
                  x1={pts[i - 1]![0]}
                  y1={pts[i - 1]![1]}
                  x2={p[0]}
                  y2={p[1]}
                  stroke={item.color}
                  strokeWidth={2}
                />
              )}
              <circle cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 2.6 : 1.6} fill={item.color} />
            </g>
          ),
      )}
    </svg>
  );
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
  const ref = useRef<HTMLDialogElement>(null);
  const [o, set] = useState(initial);
  const still = useStillBackground();
  const [pause, setPause] = useState(still);
  const choices = items.filter((t) => individuallySelectable(t) && !o.hidden.includes(t.group));
  const board = boardItems(items, o);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function move(i: number, offset: number) {
    const order = [...o.order];
    order.splice(i + offset, 0, ...order.splice(i, 1));
    set({ ...o, order });
  }
  return (
    <dialog
      className="quest-editor"
      ref={ref}
      aria-label="Customize workspace"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="q-between">
          <h2>Customize workspace</h2>
          <button onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p>Choose what appears on Today. These settings apply to this browser.</p>
        <label>
          Default view
          <select value={o.view} onChange={(e) => set({ ...o, view: e.target.value })}>
            <option>Graph</option>
            <option>List</option>
          </select>
        </label>
        <label>
          Node style
          <select value={o.finish} onChange={(e) => set({ ...o, finish: e.target.value })}>
            <option>Spheres</option>
            <option>Classic</option>
            <option>Glass</option>
            <option>Flat</option>
          </select>
        </label>
        <label>
          Start with
          <select
            value={board.some((i) => i.id === o.focus) ? o.focus : ""}
            onChange={(e) => set({ ...o, focus: e.target.value })}
          >
            <option value="">First visible item</option>
            {board.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <h3>Sections</h3>
        {o.order.map((g, i) => (
          <div className="quest-setting" key={g}>
            <label>
              <input
                type="checkbox"
                checked={!o.hidden.includes(g)}
                disabled={o.hidden.length === 3 && !o.hidden.includes(g)}
                onChange={(e) =>
                  set({ ...o, hidden: e.target.checked ? o.hidden.filter((k) => k !== g) : [...o.hidden, g] })
                }
              />
              {g === "Tracker" ? "Trackers" : g === "Curriculum" ? "Learning" : g}
            </label>
            <button disabled={!i} onClick={() => move(i, -1)} aria-label={"Move " + g + " up"}>
              <ArrowUp size={15} />
            </button>
            <button
              disabled={i === o.order.length - 1}
              onClick={() => move(i, 1)}
              aria-label={"Move " + g + " down"}
            >
              <ArrowDown size={15} />
            </button>
          </div>
        ))}
        {choices.length > 0 && (
          <details className="q-items">
            <summary>
              Graph and list items{" "}
              <span>
                {choices.filter((i) => !o.omitted.includes(i.id)).length} of {choices.length}
              </span>
            </summary>
            <p>Choose which trackers and fields appear. Totals still include all your data.</p>
            {choices.map((item) => (
              <label key={item.id}>
                <input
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
          <input type="checkbox" checked={o.dense} onChange={(e) => set({ ...o, dense: e.target.checked })} />
          Compact rows
        </label>
        <label>
          <input
            type="checkbox"
            checked={o.insights}
            onChange={(e) => set({ ...o, insights: e.target.checked })}
          />
          Show brief and insights
        </label>
        <label>
          <input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} />
          Use still backgrounds
        </label>
        {!board.length && <p role="status">Select an item to show on Today.</p>}
        <footer className="q-between">
          <button
            onClick={() => {
              set(defaults);
              setPause(false);
            }}
          >
            Reset
          </button>
          <button className="q-action" disabled={!board.length} onClick={() => change(o, pause)}>
            Save layout
          </button>
        </footer>
      </section>
    </dialog>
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
  name,
  storage,
  items,
  date,
  reportDone,
  streak,
  credit,
  children,
  demo = false,
}: DeskProps) {
  const key = "reports-quest:layout:v1:" + storage;
  const existing = useLayout(key);
  const [choice, setOpts] = useState<Options>();
  const opts = choice ?? existing;
  const [selection, select] = useState<string>();
  const [mode, setView] = useState<string>();
  const view = mode ?? opts.view;
  const active = selection ?? opts.focus;
  const [edit, openEditor] = useWorkspaceDialog("#customize", !demo);
  const [page, turn] = useState(0);
  const [saved, save] = useState(true);
  const [filter, filterBy] = useState("All");
  function update(next: Options, still: boolean) {
    const persisted = setStillBackground(still);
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
    learning.length === 1 ? "1 field" : learning.length ? learning.length + " fields" : "Open Learn";
  function choose(id: string) {
    select(id);
  }
  return (
    <div className={"quest " + (opts.dense ? "dense" : "")}>
      <header className="q-between">
        <div>
          <div className="q-label">{date}</div>
          <h1>{name ? "Your day, " + name : "Today"}</h1>
        </div>
        <div className="q-actions">
          <button className="q-layout" onClick={() => openEditor(true)} aria-label="Customize workspace">
            <SlidersHorizontal size={15} />
            <span>Customize</span>
          </button>
          <a className="q-action" href={demo ? "#example-report" : "/reports/daily"}>
            {reportDone ? "Review report" : "Write report"}
          </a>
        </div>
      </header>
      {!saved && <p role="status">This browser blocks saved preferences. Changes last until you reload.</p>}
      <section className="q-overview">
        <BentoCard className="!p-0 q-map-card">
          <div className="q-between q-map-head">
            <select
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
            </select>
            <div className="q-switch">
              <button
                aria-pressed={view === "Graph"}
                onClick={() => {
                  setView("Graph");
                  turn(Math.max(0, Math.floor(scope.findIndex((t) => t.id === active) / 7)));
                }}
              >
                Graph
              </button>
              <button aria-pressed={view === "List"} onClick={() => setView("List")}>
                List
              </button>
            </div>
          </div>
          {rows.length ? (
            view === "Graph" ? (
              <MapPlot finish={opts.finish} items={plotted} selected={selected?.id} choose={choose} />
            ) : (
              <div className="quest-list">
                {rows.map((t) => (
                  <button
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
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="q-blank">
              <p>No items in this view.</p>
              <button
                onClick={() => {
                  filterBy("All");
                  openEditor(true);
                }}
              >
                Choose sections
              </button>
            </div>
          )}
          {selected && (
            <div className="q-mobile-current">
              <span>
                {selected.label} · {selected.score === null ? selected.status : selected.score + "%"}
              </span>
              <a className="q-link" href={selected.href}>
                {selected.action}
              </a>
            </div>
          )}
          <div className="q-between q-caption">
            <span>
              {scope.length} {scope.length === 1 ? "item" : "items"} ·{" "}
              {view === "Graph" ? "Select a node" : "Select a row"}
            </span>
            {pages > 1 && view === "Graph" ? (
              <div>
                <button
                  onClick={() => {
                    turn(at - 1);
                    select("");
                  }}
                  disabled={at === 0}
                >
                  Previous
                </button>{" "}
                {at + 1} / {pages}{" "}
                <button
                  disabled={at === pages - 1}
                  onClick={() => {
                    turn(at + 1);
                    select("");
                  }}
                >
                  Next
                </button>
              </div>
            ) : (
              <span>{demo ? "Sample data" : "Personal workspace"}</span>
            )}
          </div>
        </BentoCard>
        <div className="q-right">
          <BentoCard className="q-selected" delay={0.04}>
            {selected ? (
              <div aria-live="polite">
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
                <p>{selected.description}</p>
                {selected.group === "Report" && selected.samples.length > 0 && (
                  <div className="q-week">
                    <Spark item={selected} />
                    <span>
                      {selected.samples.filter((s) => s !== null).length} reports in the last 7 days
                    </span>
                  </div>
                )}
                <a className="q-link" href={selected.href}>
                  {selected.action}
                </a>
              </div>
            ) : (
              <p>Select a section to see details.</p>
            )}
          </BentoCard>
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
      </section>
      {(categories.includes("Tracker") || demo) && trackers.length > 0 && (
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
