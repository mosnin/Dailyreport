"use client";
import { useId, useState, useEffect, useRef } from "react";
import { sphereSprite } from "./orbit/light";
import type { Item } from "./Workspace";

const round = (v: number) => Math.round(v * 1000) / 1000;

// Use the same surface as the curriculum graph. Cache one image per swatch,
// even when the two responsive views contain the same nodes.
const cache = new Map<string, string>();
function Pearl({ color, r, finish }: { color: string; r: number; finish: string }) {
  const image = useRef<SVGImageElement>(null);
  useEffect(() => {
    const key = color + finish;
    if (!image.current) return;
    try {
      if (!cache.has(key)) {
        if (cache.size >= 64) cache.clear();
        cache.set(key, sphereSprite(color, finish, 44).toDataURL());
      }
      image.current.setAttribute("href", cache.get(key)!);
    } catch {
      image.current.removeAttribute("href");
    }
  }, [color, finish]);
  return (
    <>
      <circle r={r} fill={color} />
      {finish !== "Flat" && (
        <image ref={image} width={2 * r} height={2 * r} x={-r} y={-r} pointerEvents="none" />
      )}
    </>
  );
}

function point(i: number, n: number, narrow: boolean) {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const x = (narrow ? 126 : 248) * Math.cos(angle);
  const y = (narrow ? 200 : 143) * Math.sin(angle);
  return { x: round(x), y: round(y), angle };
}

function Plot({
  items,
  narrow,
  selected,
  choose,
  finish,
}: {
  items: Item[];
  narrow: boolean;
  selected: string;
  finish: string;
  choose: (id: string) => void;
}) {
  const suffix = useId().replace(/:/g, "");
  const w = narrow ? 420 : 750,
    h = narrow ? 570 : 436;
  const [hover, setHover] = useState("");
  const positions = items.map((item, i) => ({ ...item, ...point(i, items.length, narrow) }));
  const active = hover || selected;
  return (
    <svg
      className={narrow ? "map-small" : "map-wide"}
      viewBox={[-w / 2, -h / 2, w, h].join(" ")}
      aria-label="Today and connected trackers. Select a node for details."
    >
      <defs>
        <pattern id={suffix + "grid"} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="#ecf5ff" fillOpacity=".15" />
        </pattern>
        {positions.map(({ color, id }, i) => (
          <radialGradient key={id} id={suffix + "p" + i} cx=".32" cy=".24" r=".79">
            <stop stopColor="#fff" />
            <stop offset=".25" stopColor={color} />
            <stop offset=".74" stopColor={color} />
            <stop offset=".95" stopColor="#111935" />
            <stop offset="1" stopColor={color} />
          </radialGradient>
        ))}
      </defs>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={"url(#" + suffix + "grid)"} />
      <ellipse
        rx={narrow ? 124 : 247}
        ry={narrow ? 200 : 143}
        fill="none"
        stroke="#fff"
        opacity=".13"
        strokeDasharray="2 6"
      />
      <ellipse rx={narrow ? 83 : 147} ry={narrow ? 120 : 85} fill="none" stroke="#9cbeff" opacity=".1" />
      {positions.map(({ x, y, color, id, angle }, i) => {
        const ring = id === active;
        const c = round(Math.sin(angle) * 28);
        return (
          <g key={id}>
            <path
              d={
                "M0 0 Q" +
                round(x * 0.54 + c) +
                " " +
                round(y * 0.5 - Math.cos(angle) * 36) +
                " " +
                x +
                " " +
                y
              }
              fill="none"
              stroke={color}
              strokeOpacity={ring ? 0.95 : 0.38}
              strokeWidth={ring ? 1.8 : 1.15}
            />
            {items[i].samples.slice(-7).map((value, j, arr) => {
              const theta = angle + (j - (arr.length - 1) / 2) * 0.57;
              const distance = (narrow ? 36 : 43) + ((i + j) % 3) * 7;
              const dx = round(x + Math.cos(theta) * distance),
                dy = round(y + Math.sin(theta) * distance * 0.85);
              return (
                <g key={j} opacity={ring ? 1 : 0.74}>
                  <line x1={x} y1={y} x2={dx} y2={dy} stroke={color} strokeOpacity=".43" />
                  <circle
                    cx={dx}
                    cy={dy}
                    r={value === null ? 2.6 : 2 + value * 0.044}
                    fill={value === null ? "#364050" : "url(#" + suffix + "p" + i + ")"}
                    stroke={color}
                    strokeOpacity=".6"
                  >
                    <title>
                      {(j === arr.length - 1
                        ? "Today"
                        : arr.length - 1 - j + (arr.length - 1 - j === 1 ? " day ago" : " days ago")) +
                        " · " +
                        (items[i].group === "Report"
                          ? value === null
                            ? "No report"
                            : "Submitted"
                          : value === null
                            ? "No data"
                            : value + "%")}
                    </title>
                  </circle>
                </g>
              );
            })}
          </g>
        );
      })}
      <g className="map-core">
        <circle r="51" stroke="#afceff" strokeOpacity=".35" fill="#1a2540" fillOpacity=".72" />
        <Pearl r={42} color="#a7c9ff" finish={finish} />
        <text
          y="6"
          textAnchor="middle"
          fontSize="17"
          fill="white"
          fontWeight="570"
          style={{ textShadow: "0 1px 8px #142653,0 1px 3px #0e1630" }}
        >
          Today
        </text>
      </g>
      {positions.map(({ x, y, id, color, label, score }) => {
        const hot = active === id;
        const short = Array.from(label).length > 16 ? Array.from(label).slice(0, 15).join("") + "…" : label;
        const width = Math.min(164, short.length * 8 + 24);
        return (
          <g
            className="orbit-point"
            role="button"
            aria-pressed={selected === id}
            aria-label={label}
            tabIndex={0}
            key={id}
            transform={"translate(" + x + "," + y + ")"}
            onMouseEnter={() => setHover(id)}
            onMouseLeave={() => setHover("")}
            onFocus={() => setHover(id)}
            onBlur={() => setHover("")}
            onClick={() => choose(id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                choose(id);
              }
            }}
          >
            <title>{label + (score === null ? "" : " · " + score + "%")}</title>
            <circle r="32" fill="transparent" />
            <circle
              r={hot ? 29 : 23}
              stroke={color}
              strokeWidth="1.2"
              fill="#101421"
              fillOpacity=".6"
              strokeOpacity={hot ? 0.9 : 0.3}
            />
            <Pearl r={hot ? 22 : 18} color={color} finish={finish} />
            <rect
              y="27"
              x={-width / 2}
              width={width}
              height="26"
              rx="10"
              fill="#171b24"
              stroke={hot ? color : "#ffffff20"}
            />
            <text
              y="44"
              fill="#f6f9ff"
              fontSize={narrow ? 14.4 : 14.2}
              letterSpacing="-.34"
              textAnchor="middle"
              fontWeight="560"
            >
              {short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export function MapPlot(props: {
  items: Item[];
  selected: string;
  finish: string;
  choose: (id: string) => void;
}) {
  return (
    <div className="map-plot">
      <Plot {...props} narrow={false} />
      <Plot {...props} narrow />
    </div>
  );
}
