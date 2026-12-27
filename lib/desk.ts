export type Item = {
  id: string;
  label: string;
  group: "Tracker" | "Curriculum" | "Report" | "Practice";
  score: number | null;
  samples: (number | null)[];
  color: string;
  description: string;
  href: string;
  action: string;
  status: string;
};

export const defaults = {
  view: "Graph",
  finish: "Spheres",
  dense: false,
  order: ["Report", "Tracker", "Curriculum", "Practice"],
  hidden: [] as string[],
  omitted: [] as string[],
  insights: true,
  focus: "",
};
export type Options = typeof defaults;

export function validOptions(data: Partial<Options> | null): Options {
  if (!Array.isArray(data?.order) || !Array.isArray(data?.hidden)) return defaults;
  const order = [...new Set([...data.order, ...defaults.order])].filter((k) => defaults.order.includes(k));
  const hidden = [...new Set(data.hidden)].filter((g) => order.includes(g)).slice(0, 3);
  const omitted = Array.isArray(data.omitted)
    ? [...new Set(data.omitted)].filter((v) => typeof v === "string" && !!v)
    : [];
  return {
    order,
    hidden,
    omitted,
    finish:
      data.finish && ["Spheres", "Classic", "Flat", "Glass"].includes(data.finish) ? data.finish : "Spheres",
    focus: typeof data.focus === "string" && !omitted.includes(data.focus) ? data.focus : "",
    dense: data.dense === true,
    insights: data.insights !== false,
    view: data.view === "List" ? "List" : "Graph",
  };
}
export function individuallySelectable(item: Item) {
  return item.group === "Tracker" || (item.group === "Curriculum" && item.id.startsWith("field-"));
}

// This is a presentation filter. It must never change totals or a tracker score.
export function boardItems(items: Item[], opts: Options) {
  const skipped = new Set(opts.omitted);
  return opts.order
    .filter((group) => !opts.hidden.includes(group))
    .flatMap((group) =>
      items.filter(
        (item) => item.group === group && (!individuallySelectable(item) || !skipped.has(item.id)),
      ),
    );
}
