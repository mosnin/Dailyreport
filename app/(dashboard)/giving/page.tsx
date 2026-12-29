"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { useToday } from "@/hooks/useReportCalendar";
import { isDay, shiftDay } from "@/lib/progress";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Textarea } from "@/components/ui/fields";
import { Confirm } from "@/components/ui/confirm";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pencil, Trash2 } from "@/components/icons";

type Entry = Doc<"givingEntries">;
const dateName = (d: string) => format(parseISO(d), "EEE, MMM d, yyyy");

function EntryRow({ item }: { item: Entry }) {
  const [editing, edit] = useState<{ before: string; text: string } | null>(null);
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const update = useMutation(api.giving.updateText);
  const remove = useMutation(api.giving.remove);
  if (editing)
    return (
      <Form
        className="rq-gift-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !editing.text.trim()) return;
          wait(true);
          fail(false);
          try {
            await update({ id: item._id, expectedText: editing.before, text: editing.text.trim() });
            edit(null);
            toast.success("Entry updated.");
          } catch {
            fail(true);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Edit entry
          <Textarea
            autoFocus
            required
            rows={3}
            value={editing.text}
            disabled={busy}
            onChange={(e) => edit({ ...editing, text: e.target.value })}
          />
        </label>
        {editing.before !== item.text ? (
          <p role="alert">This entry changed elsewhere. Copy your edits before reopening it.</p>
        ) : (
          failed && <p role="alert">We couldn’t confirm the save. Your edits are still here.</p>
        )}
        <div className="flex gap-3">
          <Button type="submit" disabled={busy || !editing.text.trim() || item.text !== editing.before}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => edit(null)}>
            Cancel
          </Button>
        </div>
      </Form>
    );
  return (
    <div className="flex gap-3 items-start py-2">
      <p className="text-[15px] text-foreground leading-relaxed flex-1 min-w-0 whitespace-pre-wrap py-2">
        {item.text}
      </p>
      <Pressable
        className="rq-icon"
        aria-label={"Edit entry " + item.text.slice(0, 60)}
        onClick={() => {
          fail(false);
          edit({ before: item.text, text: item.text });
        }}
      >
        <Pencil />
      </Pressable>
      <Confirm
        title="Delete this entry?"
        label={"Delete entry " + item.text.slice(0, 60)}
        className="rq-icon"
        detail={"This permanently deletes your entry for " + dateName(item.date) + "."}
        action="Delete entry"
        onConfirm={async () => {
          await remove({ id: item._id, expectedText: item.text });
          toast.success("Entry deleted.");
        }}
      >
        <Trash2 />
      </Confirm>
    </div>
  );
}

export default function GivingPage() {
  const { convexUserId: userId } = useConvexUser();
  const today = useToday();
  const [day, select] = useState(today);
  const [drafts, keep] = useState<Record<string, string>>({});
  const text = drafts[day] ?? "";
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const [limit, show] = useState(8);
  const entries = useQuery(api.giving.listByDate, userId ? { userId, date: day } : "skip");
  const recent = useQuery(api.giving.listRecent, userId ? { userId } : "skip");
  const add = useMutation(api.giving.add);
  const byDate = new Map<string, Entry[]>();
  for (const item of recent ?? []) {
    if (isDay(item.date) && item.date !== day) {
      const items = byDate.get(item.date) ?? [];
      items.push(item);
      byDate.set(item.date, items);
    }
  }
  function navigate(date: string) {
    fail(false);
    select(date);
    document.getElementById("giving-day")?.focus();
  }
  return (
    <div className="rq-reflect max-w-3xl mx-auto">
      <PageHeader title="Giving" eyebrow="Journal" />
      <nav className="rq-gift-days" aria-label="Giving history">
        <Pressable
          className="rq-icon"
          disabled={busy}
          aria-label="Previous day"
          onClick={() => navigate(shiftDay(day, -1))}
        >
          <ChevronLeft />
        </Pressable>
        <h2 id="giving-day" tabIndex={-1} aria-live="polite">
          {dateName(day)}
        </h2>
        <Pressable
          className="rq-icon"
          disabled={busy || day >= today}
          aria-label="Next day"
          onClick={() => navigate(shiftDay(day, 1))}
        >
          <ChevronRight />
        </Pressable>
        {day !== today && (
          <Pressable className="rq-text-link min-h-11" disabled={busy} onClick={() => navigate(today)}>
            Today
          </Pressable>
        )}
      </nav>
      <BentoCard>
        <Form
          className="rq-gift-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!userId || !text.trim() || busy) return;
            wait(true);
            fail(false);
            try {
              await add({ userId, date: day, text: text.trim() });
              keep((old) => ({ ...old, [day]: "" }));
              toast.success("Entry saved.");
            } catch {
              fail(true);
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            What did you give?
            <Textarea
              required
              rows={3}
              placeholder="I helped a classmate prepare for an interview."
              disabled={busy}
              value={text}
              onChange={(e) => keep({ ...drafts, [day]: e.target.value })}
            />
          </label>
          {failed && <p role="alert">We couldn’t confirm the save. Check the entries below before trying again.</p>}
          <div>
            <Button type="submit" disabled={busy || !userId || !text.trim()}>
              {busy ? "Saving…" : "Add entry"}
            </Button>
          </div>
        </Form>
      </BentoCard>
      <section className="mt-7" aria-label="Entries for this day">
        {!entries ? (
          <Skeleton className="h-14" />
        ) : entries.length ? (
          <div className="divide-y divide-border">
            {entries.map((item) => (
              <EntryRow key={item._id} item={item} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No entries for this day.</p>
        )}
      </section>
      {byDate.size > 0 && (
        <section className="mt-8">
          <h2>Other days</h2>
          <ul className="divide-y divide-border mt-3">
            {Array.from(byDate)
              .slice(0, limit)
              .map(([date, items]) => (
                <li key={date}>
                  <Pressable className="rq-gift-prev" disabled={busy} onClick={() => navigate(date)}>
                    <span>{dateName(date)}</span>
                    <span className="text-muted-foreground text-sm line-clamp-2">{items[0].text}</span>
                    <span className="flex items-center gap-2 tabular-nums">
                      {items.length}
                      <ChevronRight size={15} />
                    </span>
                  </Pressable>
                </li>
              ))}
          </ul>
          {byDate.size > limit && (
            <Pressable className="rq-text-link min-h-11" onClick={() => show((n) => n + 12)}>
              More days
            </Pressable>
          )}
        </section>
      )}
      <Link className="rq-text-link min-h-11 mt-7" href="/patterns">
        View patterns
        <ArrowUpRight />
      </Link>
    </div>
  );
}
