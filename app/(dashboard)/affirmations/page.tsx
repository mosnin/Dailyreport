"use client";
import { DisclosureTitle } from "@/components/ui/disclosure";
import Link from "next/link";
import { useRef, useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useToday } from "@/hooks/useReportCalendar";
import { Pressable, Button } from "@/components/ui/button";
import { Form, Textarea } from "@/components/ui/fields";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Confirm } from "@/components/ui/confirm";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowLeft, ArrowRight, Check, Pin, Pencil, Trash2 } from "@/components/icons";
import { StagingArea } from "@/components/affirmations/StagingArea";
import { PageHeader } from "@/components/bento/PageHeader";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { BentoCard } from "@/components/bento/BentoCard";
import { Meter } from "@/components/charts/Meter";

const target = 5;
type Item = Doc<"affirmations">;
const pinned = (a: Item) => a.pinned ?? a.source === "saved";
type Suggestion = { id: string; text: string; status: "pending" | "accepted" | "dismissed" };

function Row({ item }: { item: Item }) {
  const [draft, edit] = useState<{ before: string; text: string } | null>(null);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const pin = useMutation(api.affirmations.pin);
  const save = useMutation(api.affirmations.updateText);
  const remove = useMutation(api.affirmations.remove);
  const identity = { id: item._id, expectedText: item.text };
  const title = item.text.slice(0, 60);
  const isPinned = pinned(item);
  const stale = draft && draft.before !== item.text;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !draft.text.trim() || busy || stale) return;
    wait(true);
    fail("");
    try {
      await save({ ...identity, text: draft.text.trim() });
      edit(null);
      toast.success("Affirmation saved.");
    } catch {
      fail("We couldn’t save your edit. Check the latest version and try again.");
    } finally {
      wait(false);
    }
  }
  if (draft)
    return (
      <Form className="rq-entry grid gap-3 py-3" onSubmit={submit}>
        <label>
          Edit affirmation
          <Textarea
            autoFocus
            rows={3}
            required
            value={draft.text}
            onChange={(e) => edit({ ...draft, text: e.target.value })}
            disabled={busy}
          />
        </label>
        {stale ? (
          <div className="rq-conflict" role="alert">
            <p>Updated elsewhere · {item.text}</p>
            <Pressable
              type="button"
              className="rq-text-link min-h-11"
              onClick={() => edit({ ...draft, before: item.text })}
            >
              Keep my edit
            </Pressable>
          </div>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : null}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => edit(null)}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || stale || !draft.text.trim()}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </Form>
    );
  return (
    <div className="rq-belief">
      <Pressable
        aria-pressed={isPinned}
        className="rq-icon"
        aria-label={(isPinned ? "Unpin " : "Pin ") + title}
        disabled={busy}
        onClick={async () => {
          if (busy) return;
          wait(true);
          try {
            await pin({ id: item._id, pinned: !isPinned });
          } catch {
            toast.error("We couldn’t update your pins. Try again.");
          } finally {
            wait(false);
          }
        }}
      >
        <Pin />
      </Pressable>
      <p>{item.text}</p>
      <div className="flex">
        <Pressable
          className="rq-icon"
          aria-label={"Edit " + title}
          onClick={() => edit({ before: item.text, text: item.text })}
        >
          <Pencil />
        </Pressable>
        <Confirm
          action="Remove affirmation"
          title="Remove this affirmation?"
          label={"Remove " + title}
          className="rq-icon"
          detail="This permanently removes the affirmation from your list. Completed rounds stay on your calendar."
          onConfirm={async () => {
            await remove(identity);
            toast.success("Affirmation removed.");
          }}
        >
          <Trash2 />
        </Confirm>
      </div>
    </div>
  );
}

type Reading = { items: Item[]; start: number; day: string };
function Round({ reading, userId, close }: { reading: Reading; userId: Id<"users">; close: () => void }) {
  const { items, start, day } = reading;
  const [index, move] = useState(0);
  const [busy, wait] = useState(false);
  const [finished, complete] = useState(false);
  const [failed, fail] = useState(false);
  const record = useMutation(api.affirmations.recordRound);
  const last = index === items.length - 1;
  useEffect(() => {
    if (finished || busy) return;
    function navigate(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        move((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        move((i) => Math.max(0, i - 1));
      }
    }
    document.addEventListener("keydown", navigate, true);
    return () => document.removeEventListener("keydown", navigate, true);
  }, [busy, finished, items.length]);
  async function finish() {
    if (!last || busy || finished) return;
    wait(true);
    fail(false);
    try {
      await record({ userId, date: day, expectedRounds: start });
      complete(true);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const number = start + 1;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="rq-round" showCloseButton={!busy}>
        <DialogTitle className="text-base font-medium">
          Round {number}
          {finished ? " complete" : ""}
        </DialogTitle>
        {finished ? (
          <div className="rq-round-end">
            <ScoreRing value={(number / target) * 100} size={118} label="Completed rounds">
              <strong>
                {number > target ? number : number + " / " + target}
              </strong>
            </ScoreRing>
            <DialogDescription>
              {number >= target
                ? "You’ve reached today’s goal."
                : number === target - 1
                  ? "One more round to reach your goal."
                  : target - number + " rounds to reach your goal."}
            </DialogDescription>
            <Button onClick={close}>Done</Button>
          </div>
        ) : (
          <>
            <DialogDescription>
              {index + 1} of {items.length}
            </DialogDescription>
            <Meter value={index + 1} max={items.length} label="Reading progress" height={5} />
            <p className="rq-round-text" key={index} aria-live="polite">
              {items[index].text}
            </p>
            {failed && <p role="alert">We couldn’t confirm this round. Check your connection and finish it again.</p>}
            <div className="flex items-center gap-3 justify-between">
              <Button variant="secondary" disabled={!index || busy} onClick={() => move(index - 1)}>
                <ArrowLeft size={16} />
                Back
              </Button>
              {last ? (
                <Button disabled={busy} onClick={finish}>
                  {busy ? "Saving…" : "Finish round"}
                  <Check size={16} />
                </Button>
              ) : (
                <Button onClick={() => move(index + 1)}>
                  Next
                  <ArrowRight size={16} />
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Suggestions({ userId }: { userId: Id<"users"> }) {
  const generate = useAction(api.ai.generateAffirmations);
  const vision = useAction(api.ai.parseVisionToAffirmations);
  const save = useMutation(api.affirmations.add);
  const [text, type] = useState("");
  const [pending, wait] = useState("");
  const [staged, show] = useState<Suggestion[]>([]);
  const panel = useRef<HTMLDivElement>(null);
  const reviewing = !!staged.length;
  useEffect(() => {
    if (reviewing) panel.current?.focus();
  }, [reviewing]);
  function result(id: string, status: Suggestion["status"]) {
    show((before) => before.map((s) => (s.id === id ? { ...s, status } : s)));
  }
  async function propose(from: "journal" | "vision") {
    if (pending || reviewing || (from === "vision" && !text.trim())) return;
    wait(from);
    try {
      const ideas =
        from === "vision"
          ? await vision({ userId, text: text.trim() })
          : await generate({ userId, count: target });
      const rows = ideas
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);
      if (!rows.length) throw Error();
      show(rows.map((text, i) => ({ id: "idea-" + i, text, status: "pending" })));
    } catch {
      toast.error("We couldn’t draft suggestions. Try again or write your own affirmation.");
    } finally {
      wait("");
    }
  }
  return (
    <details className="rq-draft-choice">
      <DisclosureTitle>Draft affirmations with AI</DisclosureTitle>
      <div ref={panel} tabIndex={-1}>
        {reviewing ? (
          <StagingArea
            items={staged}
            busy={!!pending}
            onAccept={async (id) => {
              const item = staged.find((s) => s.id === id);
              if (!item || pending) return;
              wait(id);
              try {
                await save({ userId, text: item.text, source: "ai" });
                result(id, "accepted");
              } catch {
                toast.error("We couldn’t confirm the save. Check your list before adding this suggestion again.");
              } finally {
                wait("");
              }
            }}
            onDismiss={(id) => result(id, "dismissed")}
            onDone={() => show([])}
          />
        ) : (
          <>
            <div className="rq-review-choice">
              <p>
                OpenAI uses up to five recent reports, current goals, visions and writing preferences to suggest affirmations.
              </p>
              <Pressable
                type="button"
                onClick={() => propose("journal")}
                disabled={!!pending}
                className="rq-text-link min-h-11"
              >
                {pending === "journal" ? "Drafting…" : "Suggest from reports"}
              </Pressable>
              <Link className="rq-text-link min-h-11" href="/customize?style=affirmation">Writing style</Link>
            </div>
            <Form
              onSubmit={(e) => {
                e.preventDefault();
                void propose("vision");
              }}
              className="rq-entry mt-4 space-y-3"
            >
              <label>
                Write a vision
                <Textarea
                  rows={3}
                  maxLength={4000}
                  required
                  disabled={!!pending}
                  value={text}
                  onChange={(e) => type(e.target.value)}
                  placeholder="What would a good day look like?"
                />
              </label>
              <p className="text-sm text-muted-foreground">
                OpenAI uses this text to suggest affirmations. You choose which ones to save.
              </p>
              <Pressable type="submit" className="rq-text-link min-h-11" disabled={!text.trim() || !!pending}>
                {pending === "vision" ? "Drafting…" : "Suggest from vision"}
              </Pressable>
            </Form>
          </>
        )}
      </div>
    </details>
  );
}

export default function Affirmations() {
  const { convexUserId: userId } = useConvexUser();
  const date = useToday();
  const items = useQuery(api.affirmations.list, userId ? { userId } : "skip");
  const session = useQuery(api.affirmations.getTodaySession, userId ? { userId, date } : "skip");
  const add = useMutation(api.affirmations.add);
  const [text, type] = useState("");
  const [saving, wait] = useState(false);
  const [error, fail] = useState("");
  const [round, read] = useState<Reading | null>(null);
  const count = session?.rounds ?? 0;
  const sorted = [...(items ?? [])].sort((a, b) => Number(pinned(b)) - Number(pinned(a)));
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !text.trim() || saving) return;
    wait(true);
    fail("");
    try {
      await add({ userId, text: text.trim(), source: "manual" });
      type("");
      toast.success("Affirmation added.");
    } catch {
      fail("We couldn’t confirm the save. Your text is still here. Check your list before trying again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="rq-reflect max-w-2xl mx-auto space-y-5">
      <PageHeader title="Affirmations" eyebrow={format(parseISO(date), "EEEE, MMMM d")} />
      {!items || !userId || session === undefined ? (
        <Skeleton className="h-52 w-full" />
      ) : (
        <>
          {(!!items.length || count > 0) && (
            <BentoCard className="rq-round-header">
              <ScoreRing size={72} stroke={6} label="Rounds today" value={(count / target) * 100}>
                <strong>
                  {count > target ? count : count + " / " + target}
                </strong>
              </ScoreRing>
              <div>
                <h2>{count >= target ? "Daily goal reached" : "Today’s practice"}</h2>
                <p>{count === 1 ? "1 round complete" : count + " rounds complete"}</p>
              </div>
              {items.length > 0 && (
                <Button onClick={() => read({ items: sorted, start: count, day: date })}>
                  {count === 0 ? "Start round" : "Start another round"}
                  <ArrowRight size={16} />
                </Button>
              )}
            </BentoCard>
          )}
          <BentoCard className="rq-beliefs">
            {items.length > 0 && (
              <div className="divide-y divide-border">
                {sorted.map((item) => (
                  <Row key={item._id} item={item} />
                ))}
              </div>
            )}
            <Form className="rq-entry grid gap-3" onSubmit={submit}>
              <label>
                New affirmation
                <Textarea
                  value={text}
                  maxLength={2000}
                  disabled={saving}
                  rows={3}
                  onChange={(e) => type(e.target.value)}
                  required
                  placeholder="I ask for feedback while there’s still time to use it."
                />
              </label>
              <Button className="justify-self-end" disabled={!text.trim() || saving} type="submit">
                {saving ? "Saving…" : "Add affirmation"}
              </Button>
              {error && <p role="alert">{error}</p>}
            </Form>
          </BentoCard>
          <Suggestions userId={userId} />
          {round && <Round reading={round} userId={userId} close={() => read(null)} />}
        </>
      )}
    </div>
  );
}
