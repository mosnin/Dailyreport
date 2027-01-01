export type HitType = "daily" | "weekly" | "note" | "page" | "tracker" | "evidence";
export type Hit = {
  kind: HitType;
  title: string;
  date: string;
  preview: string;
  href: string;
  weight: number;
};
export type Matches = { hits: Hit[]; previous: string | null };
export type Found = { historyPending?: boolean; hits: Hit[]; learning: boolean; records: boolean; total: number };

const simplify = (v: string) =>
  v
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
export function collectText(v: unknown, depth = 0): string {
  if (!v || depth > 6) return "";
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v))
    return v
      .map((a) => collectText(a, depth + 1))
      .filter(Boolean)
      .join(" · ");
  // Only prose belongs in results. Never search stored IDs or attachment metadata.
  if (typeof v === "object")
    return Object.entries(v)
      .filter(([k]) => !/^(?:_.*|.*Id|.*Ids|id|date|embedding|url|token|email|metadata)$/i.test(k))
      .map(([, a]) => collectText(a, depth + 1))
      .filter(Boolean)
      .join(" · ");
  return "";
}

export function excerpt(text: string) {
  return text
    .replace(/^ {0,3}(?:#{1,6}|>|[-*+])\s+/gm, "")
    .replace(/!?\[([^\]\n]{0,500})\]\([^\n)]{0,1800}\)/g, "$1")
    .replace(/(\*\*|__|\x60|~~)([^\n]{1,500}?)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim();
}

export function finder(input: string) {
  const phrase = simplify(input);
  if (!phrase || input.length > 160) throw Error("Enter 1 to 160 characters.");
  const terms = [...new Set(phrase.split(" "))];
  const hits: Hit[] = [];
  function consider(kind: HitType, title: string, href: string, body: string, date = "") {
    const head = simplify(title);
    const text = excerpt(body);
    const context = simplify(text);
    const search = head + " " + date + " " + context;
    if (!terms.every((t) => search.includes(t))) return;
    const weight =
      head === phrase || date === phrase
        ? 5
        : head.startsWith(phrase)
          ? 4
          : head.includes(phrase)
            ? 3
            : context.includes(phrase)
              ? 2
              : 1;
    const index = context.includes(phrase)
      ? context.indexOf(phrase)
      : Math.min(...terms.map((t) => context.indexOf(t)).filter((i) => i >= 0));
    const start = Number.isFinite(index) ? Math.max(0, index - 45) : 0;
    const preview =
      (start ? "…" : "") + text.slice(start, start + 180) + (text.length > start + 180 ? "…" : "");
    hits.push({ kind, title: title.slice(0, 190), preview, date, href, weight });
  }
  return { hits, consider };
}

export function rank(hits: Hit[]) {
  return hits.sort(
    (a, b) => b.weight - a.weight || b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
  );
}

export async function findRecords(
  through: string,
  read: (through: string, first: boolean) => Promise<Matches>,
) {
  const hits: Hit[] = [];
  let end: string | null = through;
  while (end) {
    const window: Matches = await read(end, through === end);
    hits.push(...window.hits);
    if (window.previous && window.previous >= end) throw Error("Invalid search window");
    end = window.previous;
  }
  return hits;
}

// Reserve room for matches from every section, even when one curriculum
// has more than a hundred matching pages.
export function combineMatches(records: Hit[] | null, learning: Hit[] | null): Found {
  const matches = rank([...(records ?? []), ...(learning ?? [])]);
  const counts = new Map<HitType, number>();
  const hits = matches.filter((h) => {
    const n = (counts.get(h.kind) ?? 0) + 1;
    counts.set(h.kind, n);
    return n <= 60;
  });
  return { hits, records: !!records, learning: !!learning, total: matches.length };
}
