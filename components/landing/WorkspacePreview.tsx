"use client";

import { useState } from "react";
import { BentoCard } from "@/components/bento/BentoCard";
import { MapPlot } from "@/components/workspace/Map";
import { report, trackers, fields } from "@/components/workspace/sample";

const items = [report, ...trackers, ...fields];
export function WorkspacePreview() {
  const [id, set] = useState("report");
  const selected = items.find((t) => t.id === id) ?? report;
  const learn = selected.group === "Curriculum";
  return (
    <div className="quest">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] items-center">
        <div>
          <div className="q-switch mb-6 w-fit">
            <button aria-pressed={!learn} onClick={() => set("report")}>
              Reports
            </button>
            <button aria-pressed={learn} onClick={() => set(fields[0].id)}>
              Learn
            </button>
          </div>
          <h2 className="!text-4xl sm:!text-5xl !leading-[1.06]">
            {learn ? "See what you can demonstrate." : "Start with your day."}
          </h2>
          <p className="mt-5 leading-relaxed text-neutral-300">
            {learn
              ? "Choose a field, break it down into systems and connect each objective to evidence. Your AI agent can assess your work through MCP or the CLI."
              : "Write a short reflection. Add trackers for the things you care about, from sleep to focused work. Choose your own targets and decide how each one counts."}
          </p>
          <a className="q-action mt-7 w-fit" href={learn ? "/explore/learn" : "/explore"}>
            {learn ? "Explore a curriculum" : "Try the workspace"}
          </a>
        </div>
        <BentoCard className="!p-1 q-map-card">
          <div className="q-between px-5 pt-4">
            <span className="q-label">Sample data</span>
            <span className="text-xs text-neutral-400">Select a node</span>
          </div>
          <MapPlot finish="Spheres" items={items} selected={id} choose={set} />
          <div className="px-5 pt-4 pb-5 border-t border-white/10 min-h-28" aria-live="polite">
            <div className="q-between">
              <h3>{selected.label}</h3>
              <span className="text-xs" style={{ color: selected.color }}>
                {selected.status}
              </span>
            </div>
            <p className="mt-2 text-sm text-neutral-300">{selected.description}</p>
          </div>
        </BentoCard>
      </div>
    </div>
  );
}
