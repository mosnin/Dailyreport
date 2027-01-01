"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import Link from "next/link";
import { useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useFind } from "@/hooks/useFind";
import { useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { collectText, type Hit } from "@/lib/find";
import { kindIcon, kindLabel } from "@/components/workspace/find";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Input } from "@/components/ui/fields";
import { PageHeader } from "@/components/bento/PageHeader";
import { ArrowUpRight, BookOpen, CalendarDays, Search, X } from "@/components/icons";
import { Segments } from "@/components/ui/segments";
import "./search.css";

const sources = [
  { value: "all", label: "All" },
  { value: "reports", label: "Reports" },
  { value: "study", label: "Study notes" },
  { value: "learning", label: "Applied IQ" },
] as const;
type Source = (typeof sources)[number]["value"];
const group = (hit: Hit): Source =>
  hit.kind === "note" ? "study" : hit.kind === "page" || hit.kind === "evidence" ? "learning" : "reports";

function Results({ hits }: { hits: Hit[] }) {
  const [size, show] = useState(16);
  return (
    <>
      <ul className="rq-matches">
        {hits.slice(0, size).map((hit, i) => {
          const Icon = kindIcon[hit.kind];
          const date = hit.date ? format(parseISO(hit.date), "MMM d, yyyy") : "";
          const report = hit.kind === "daily" || hit.kind === "weekly";
          return (
            <li key={i + hit.href}>
              <Link href={hit.href} prefetch={false}>
                <Icon size={19} />
                <div>
                  <small>
                    {kindLabel[hit.kind]}
                    {!report && date && " · " + date}
                  </small>
                  <h2>{report ? (hit.kind === "weekly" ? "Week of " : "") + date : hit.title}</h2>
                  {hit.preview && <p>{hit.preview}</p>}
                </div>
                <ArrowUpRight size={16} />
              </Link>
            </li>
          );
        })}
      </ul>
      {hits.length > size && (
        <Button variant="secondary" onClick={() => show((n) => n + 16)}>
          Show more results
        </Button>
      )}
    </>
  );
}

function ByMeaning() {
  const { convexUserId } = useConvexUser();
  const semantic = useAction(api.ai.semanticSearch);
  const [input, edit] = useState("");
  const [busy, wait] = useState(false);
  const [found, show] = useState<Hit[] | null>();
  async function search() {
    if (!input.trim() || !convexUserId || busy) return;
    wait(true);
    try {
      const res = await semantic({ userId: convexUserId, query: input.trim() });
      show(
        res.flatMap((item) => {
          if (!item) return [];
          const day = item.date;
          return [
            {
              kind: item.type,
              title: kindLabel[item.type],
              href: "/reports/" + item.type + "?date=" + encodeURIComponent(day),
              date: day,
              preview: collectText(item.responses).slice(0, 180),
              weight: 0,
            },
          ];
        }),
      );
    } catch {
      show(null);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="rq-by-meaning">
      <DisclosureTitle>Search reports by meaning with AI</DisclosureTitle>
      <p>
        OpenAI receives your question. This search covers reports indexed while automatic AI analysis was on.
        Use keyword search for all entries.
      </p>
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Input
          value={input}
          onChange={(e) => {
            edit(e.target.value);
            show(undefined);
          }}
          aria-label="Question about your reports"
          maxLength={500}
          disabled={busy}
          required
          placeholder="When did I work on my thesis?"
        />
        <Button disabled={busy} type="submit">
          {busy ? "Searching…" : "Search with AI"}
        </Button>
      </Form>
      {found === null ? (
        <p role="alert">AI search is unavailable. Try a keyword above.</p>
      ) : (
        found && (found.length ? <Results hits={found} /> : <p role="status">No indexed reports match. Try a keyword above.</p>)
      )}
    </details>
  );
}

export default function SearchPage() {
  const { account } = useConvexUser();
  const [text, edit] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source>("all");
  const { response, pending, retry } = useFind(account?.id, text);
  const query = text.trim();
  const hits = (response?.hits ?? []).filter((hit) => source === "all" || group(hit) === source);

  const missing = response && !(response.learning && response.records)
    ? !response.records && !response.learning
      ? "Reports and Applied IQ"
      : !response.records ? "Reports and study notes" : "Applied IQ pages and evidence"
    : null;
  const partial = (source === "learning" || source === "all") && response?.historyPending;
  const complete = !partial && (!missing || (source !== "all" && (source === "learning" ? response?.learning : response?.records)));

  return (
    <div className="rq-lookup">
      <PageHeader title="Search" />
      <div className="rq-find">
        <Search size={20} />
        <Input
          ref={field}
          autoComplete="off"
          type="search"
          aria-label="Search reports, notes and pages"
          maxLength={160}
          value={text}
          placeholder="Search reports, notes and pages"
          onChange={(e) => {
            edit(e.target.value);
            setSource("all");
          }}
        />
        {text && (
          <Pressable
            type="button"
            aria-label="Clear search"
            onClick={() => {
              edit("");
              field.current?.focus();
            }}
          >
            <X size={18} />
          </Pressable>
        )}
      </div>
      {!query ? (
        <nav className="rq-browse" aria-label="Browse by">
          <Link href="/calendar">
            <CalendarDays />
            Report calendar
            <ArrowUpRight />
          </Link>
          <Link href="/learn#pages">
            <BookOpen />
            Learning pages
            <ArrowUpRight />
          </Link>
        </nav>
      ) : (
        <>
          <Segments value={source} onChange={setSource} label="Filter results" options={sources} />
          {pending ? (
            <p role="status">Searching…</p>
          ) : response ? (
            <>
              {partial && <p role="status">Search includes recent lessons. Earlier lessons are temporarily unavailable.</p>}
              {missing && (
                <div className="rq-review-choice">
                  <p role="status">
                    We couldn’t search {missing}.
                  </p>
                  <Button onClick={retry} variant="secondary">
                    Try again
                  </Button>
                </div>
              )}
              {(complete || hits.length > 0) && <p role="status">
                {hits.length
                  ? hits.length +
                    (hits.length === 1 ? " result" : " results") +
                    (response.total > response.hits.length ? " shown. Use a more specific search to narrow the results." : "")
                  : source === "all"
                    ? "No matches. Try fewer words or a date."
                    : "No matches in this category. Try All."}
              </p>}
              <Results hits={hits} key={query + source} />
            </>
          ) : (
            response === null && (
              <div className="rq-review-choice">
                <p role="alert">We couldn’t finish the search.</p>
                <Button onClick={retry}>Try again</Button>
              </div>
            )
          )}
        </>
      )}
      <ByMeaning key={account?.id} />
    </div>
  );
}
