"use client";
import { useState } from "react";
import { TrackerEditor } from "@/components/trackers/TrackerEditor";
import { TRACKER_TEMPLATES } from "@/lib/trackerTemplates";
import { ReportExample } from "./ReportExample";
import Link from "next/link";
import Image from "next/image";
import { DitherBackground } from "@/components/DitherBackground";
import { BentoCard } from "@/components/bento/BentoCard";
import { Workspace, type Item } from "./Workspace";
import { report, trackers, rituals, fields } from "./sample";
import { ListChecks, NotebookPen, LayoutGrid, LineChart, PanelLeftClose, PanelLeftOpen } from "lucide-react";

export function Explore() {
  const [draft, setDraft] = useState(TRACKER_TEMPLATES[0]);
  const [done, change] = useState([true, true, false]);
  const [collapsed, collapse] = useState(false);
  const items: Item[] = [
    report,
    ...trackers,
    ...fields,
    {
      id: "practice",
      group: "Practice",
      label: "Rituals",
      score: Math.round((done.filter(Boolean).length / 3) * 100),
      samples: [],
      color: "#f999bb",
      status: done.filter(Boolean).length + " / 3",
      href: "#example-rituals",
      action: "Update rituals",
      description: "Try marking a ritual complete. This example resets when you refresh.",
    },
  ];
  return (
    <>
      <DitherBackground />
      <div className="relative z-10 flex min-h-screen items-start">
        {collapsed ? (
          <button
            className="q-layout m-3 max-lg:!hidden sticky top-3"
            onClick={() => collapse(false)}
            aria-label="Show sidebar"
          >
            <PanelLeftOpen size={18} />
          </button>
        ) : (
          <aside className="q-aside hidden lg:flex flex-col shrink-0 w-60 border-r border-sidebar-border bg-sidebar/55 backdrop-blur-xl sticky top-0 h-screen">
            <div className="flex items-center justify-between px-5 h-16">
              <Link href="/">
                <Image
                  src="/logo-dark.png"
                  alt="reports.quest"
                  width={1800}
                  height={400}
                  priority
                  className="h-6 w-auto"
                />
              </Link>
              <button
                className="text-muted-foreground hover:text-white"
                aria-label="Hide sidebar"
                onClick={() => collapse(true)}
              >
                <PanelLeftClose size={17} />
              </button>
            </div>
            <nav className="q-switch mx-3 mb-4" aria-label="Workspace">
              <a href="#today" aria-current="page">
                Reports
              </a>
              <a href="/explore/learn">Learn</a>
            </nav>
            <nav className="q-demo-links" aria-label="Explore the sample">
              <span className="q-label">Sample workspace</span>
              <a href="#today">
                <ListChecks />
                Today
              </a>
              <a href="#example-report">
                <NotebookPen />
                Daily report
              </a>
              <a href="#trackers">
                <LayoutGrid />
                Trackers
              </a>
              <a href="#score">
                <LineChart />
                Life score
              </a>
              <a href="#builder">
                <LayoutGrid />
                Tracker builder
              </a>
              <span className="q-label">Your trackers</span>
              {trackers.map((t) => (
                <a href={t.href} key={t.id}>
                  <span style={{ color: t.color }}>{t.label[0]}</span>
                  {t.label}
                  <small>{t.score}</small>
                </a>
              ))}
            </nav>
            <div className="mt-auto border-t border-sidebar-border p-4 flex flex-col gap-3 text-center text-sm">
              <Link href="/sign-up" className="q-action">
                Create your workspace
              </Link>
              <Link href="/sign-in">Log in</Link>
            </div>
          </aside>
        )}
        <div id="today" className="flex flex-col flex-1 min-w-0 min-h-screen">
          <header className="lg:hidden flex items-center justify-between gap-2 px-4 py-3 bg-black/30 backdrop-blur-xl">
            <Link href="/">
              <Image
                src="/logo-dark.png"
                alt="reports.quest"
                width={1800}
                height={400}
                priority
                className="h-5 w-auto"
              />
            </Link>
            <nav aria-label="Workspace" className="q-switch">
              <a href="#today" aria-current="page">
                Reports
              </a>
              <a href="/explore/learn">Learn</a>
            </nav>
          </header>
          <main className="mx-auto w-full max-w-[1216px] px-4 pt-0 pb-8 md:px-8 md:pt-4">
            <Workspace
              name="Alex"
              storage="demo"
              date="Sample workspace · Friday, October 16"
              items={items}
              streak={12}
              credit={762}
              reportDone
              demo
            >
              <section className="q-insights">
                <BentoCard>
                  <h3>Morning brief</h3>
                  <p>
                    Two objectives in Economics still need work on price signals. Ask your agent to test how a
                    shortage changes supply decisions.
                  </p>
                  <a className="q-link mt-3" href="/explore/learn?field=s124">
                    View Economics
                  </a>
                </BentoCard>
                <BentoCard>
                  <h3>Weekly pattern</h3>
                  <p>
                    Your focus scores rose from 47 to 92 this week. Your last two days both included a walk
                    before the afternoon work block.
                  </p>
                </BentoCard>
              </section>
              <section id="example-report" className="q-reflection">
                <BentoCard>
                  <ReportExample />
                </BentoCard>
              </section>
              <section id="example-rituals" className="q-practice">
                <BentoCard>
                  <h3>Daily rituals</h3>
                  <div className="flex gap-2 flex-wrap mt-3">
                    {rituals.map((r, i) => (
                      <button
                        key={r}
                        className="q-layout"
                        aria-pressed={done[i]}
                        onClick={() => change(done.map((v, k) => (k === i ? !v : v)))}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </BentoCard>
              </section>
              <section id="builder">
                <BentoCard>
                  <h3>Try the tracker builder</h3>
                  <p className="my-2 text-sm text-neutral-300">
                    Adjust a template and preview a score. This sandbox resets on refresh.
                  </p>
                  <div className="flex gap-2 flex-wrap my-4">
                    {TRACKER_TEMPLATES.map((t) => (
                      <button className="q-layout" key={t.name} onClick={() => setDraft(t)}>
                        {t.name}
                      </button>
                    ))}
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-primary py-2">
                      Edit fields for {draft.name || "new tracker"}
                    </summary>
                    <TrackerEditor draft={draft} change={setDraft} />
                  </details>
                </BentoCard>
              </section>
              <section id="score">
                <BentoCard>
                  <h3>How the life score works</h3>
                  <p>
                    This sample averages the current scores for sleep, deep work and movement to 84%. On the
                    300 to 850 scale that comes to 762. Reports, rituals and curriculum evidence stay
                    separate.
                  </p>
                </BentoCard>
              </section>
              <Link href="/sign-up" className="q-action mx-auto my-4">
                Create your workspace
              </Link>
            </Workspace>
          </main>
        </div>
      </div>
    </>
  );
}
