"use client";
import { Pressable } from "@/components/ui/button";
import { useMemo, useState } from "react";
import Graph from "../university/app/Graph";
import { defaults } from "../university/lib/atlas.mjs";
import "../university/app/university.css";

// A weekly sample is an observation, not another activity. The underlying
// records never leave this pane or enter the curriculum graph.
export function MapPlot({ items, choose }) {
  const [help, setHelp] = useState(false);
  const net = useMemo(() => {
    const nodes = [],
      links = [];
    const hubs = items.map((item) => {
      const n = {
        name: item.label,
        detail: item.status,
        type: item.group,
        action: { id: item.id, open: item.id },
        i: nodes.length,
        color: "#d9d9d9",
        r: 8.5,
        children: [],
      };
      nodes.push(n);
      item.samples.forEach((value, i) => {
        if (value === null) return;
        const days = item.samples.length - 1 - i;
        const label = days === 0 ? "Today" : days === 1 ? "Yesterday" : days + " days ago";
        const child = {
          name: label,
          detail: item.label + " · " + value + "%",
          type: "Observation",
          action: { id: item.id + ":" + i, open: item.id },
          i: nodes.length,
          color: "#969696",
          r: 1.7 + value / 52,
          children: [],
        };
        nodes.push(child);
        links.push({ source: n, target: child, kind: "recorded", confidence: 1 });
        n.children.push(child);
      });
      return n;
    });
    return { nodes, hubs, links, groups: [], lab: false, level: 0 };
  }, [items]);
  const opt = useMemo(() => ({ ...defaults, labels: 1 }), []);
  return (
    <div className="map-plot university">
      <Graph net={net} opt={opt} onPick={(action) => choose(action.open)} help={() => setHelp(!help)} />
      {help && (
        <Pressable className="reportGraphHelp" onClick={() => setHelp(false)}>
          Select an item to review it. Small points show observations from the last seven days. Drag to
          rotate, Shift-drag to pan. Click to dismiss.
        </Pressable>
      )}
    </div>
  );
}
