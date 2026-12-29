"use client";
import { DisclosureTitle } from "@/components/ui/disclosure";
import { Pressable } from "@/components/ui/button";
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
      color: "#c0c1bd",
      status: done.filter(Boolean).length + " / 3",
      href: "#example-rituals",
      action: "Update rituals",
      description: "",
    },
  ];
  return (
    <ExampleBar>
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 md:px-8 pt-5">
        <fieldset id="example-report" className="q-reflection exampleEditor min-w-0"
          disabled={!ready} aria-label="Sample daily report" aria-busy={!ready}>
          <ReportExample ready={ready} />
        </fieldset>
        <Workspace
          name="Alex"
          storage="demo"
          date="Friday, October 16"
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
                  <Pressable
                    key={r}
                    className="q-layout"
                    aria-pressed={done[i]}
                    onClick={() => change(done.map((v, k) => (k === i ? !v : v)))}
                  >
                    {r}
                  </Pressable>
                ))}
              </div>
            </BentoCard>
          </section>
          <fieldset id="builder" className="min-w-0" disabled={!ready}
            aria-label="Sample tracker builder" aria-busy={!ready}>
            <BentoCard>
              <h3>Tracker builder</h3>
              <div className="flex gap-2 flex-wrap my-4">
                {TRACKER_TEMPLATES.map((t) => (
                  <Pressable className="q-layout" key={t.name} onClick={() => setDraft(t)}>
                    {t.name}
                  </Pressable>
                ))}
              </div>
              <details>
                <DisclosureTitle className="cursor-pointer text-sm font-medium text-primary py-2">
                  Edit fields for {draft.name || "new tracker"}
                </DisclosureTitle>
                <TrackerEditor draft={draft} change={setDraft} />
              </details>
            </BentoCard>
          </fieldset>
          <section id="score">
            <BentoCard>
              <h3>How the life score works</h3>
              <p>
                Sleep, deep work and movement average 84%, or 762 on the 300–850 scale.
              </p>
            </BentoCard>
          </section>
          <Link href="/sign-up" className="q-action mx-auto my-4">
            Create your workspace
          </Link>
        </Workspace>
      </main>
          </ExampleBar>
  );
}
