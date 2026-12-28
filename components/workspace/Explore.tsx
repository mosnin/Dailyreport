"use client";
import { useState, useSyncExternalStore } from "react";
import { TrackerEditor } from "@/components/trackers/TrackerEditor";
import { TRACKER_TEMPLATES } from "@/lib/trackerTemplates";
import { ReportExample } from "./ReportExample";
import Link from "next/link";
import { ExampleBar } from "@/components/layout/ReportBar";
import { BentoCard } from "@/components/bento/BentoCard";
import { Workspace, type Item } from "./Workspace";
import { report, trackers, rituals, fields } from "./sample";

// The server renders the example before React can receive edits. An early
// keystroke would be overwritten when the controlled inputs take over.
const subscribe = () => () => {};

export function Explore() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [draft, setDraft] = useState(TRACKER_TEMPLATES[0]);
  const [done, change] = useState([true, true, false]);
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
    <div className="reportsApp">
      <ExampleBar />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8 pt-5">
        <fieldset id="example-report" className="q-reflection exampleEditor min-w-0"
          disabled={!ready} aria-label="Sample daily report" aria-busy={!ready}>
          <ReportExample ready={ready} />
        </fieldset>
        <Workspace
          name="Alex"
          storage="demo"
          date="Sample · Friday, October 16"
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
                Your focus scores rose from 47 to 92 this week. Your last two days both included a walk before
                the afternoon work block.
              </p>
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
          <fieldset id="builder" className="min-w-0" disabled={!ready}
            aria-label="Sample tracker builder" aria-busy={!ready}>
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
          </fieldset>
          <section id="score">
            <BentoCard>
              <h3>How the life score works</h3>
              <p>
                This sample averages the current scores for sleep, deep work and movement to 84%. On the 300
                to 850 scale that comes to 762. Reports, rituals and curriculum evidence stay separate.
              </p>
            </BentoCard>
          </section>
          <Link href="/sign-up" className="q-action mx-auto my-4">
            Create your workspace
          </Link>
        </Workspace>
      </main>
    </div>
  );
}
