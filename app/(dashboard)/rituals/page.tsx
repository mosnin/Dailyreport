"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Meter } from "@/components/charts/Meter";
import { Input, Form } from "@/components/ui/fields";
import { Button, Pressable } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowUp, ArrowDown, ArrowUpRight, Check, Pencil, Plus, Trash2 } from "@/components/icons";
import { api } from "@/convex/_generated/api";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useToday } from "@/hooks/useReportCalendar";

export default function RitualsPage() {
  const { convexUserId: userId } = useConvexUser();
  const today = useToday();
  const rituals = useQuery(api.rituals.list, userId ? { userId } : "skip");
  const log = useQuery(api.rituals.getLog, userId ? { userId, date: today } : "skip");
  const add = useMutation(api.rituals.add);
  const toggle = useMutation(api.rituals.toggle);
  const update = useMutation(api.rituals.update);
  const remove = useMutation(api.rituals.remove);
  const reorder = useMutation(api.rituals.reorder);
  const [title, type] = useState("");
  const [managing, manage] = useState(false);
  const [edit, select] = useState<{ id: string; value: string; before: string } | null>(null);
  const [pending, wait] = useState("");
  const [problem, fail] = useState("");
  const complete = new Set(log?.completedIds ?? []);
  const count = rituals?.filter((r) => complete.has(r._id)).length ?? 0;
  const size = rituals?.length ?? 0;
  async function change(key: string, operation: () => Promise<unknown>, after?: () => void) {
    if (pending) return;
    wait(key);
    fail("");
    try {
      await operation();
      after?.();
    } catch {
      fail("We couldn’t confirm the change. Check your rituals before trying again.");
    } finally {
      wait("");
    }
  }
  function move(from: number, to: number) {
    if (!rituals || from < 0 || to < 0 || to >= rituals.length) return;
    const ids = rituals.map((r) => r._id);
    const orderedIds = [...ids];
    [orderedIds[to], orderedIds[from]] = [orderedIds[from], orderedIds[to]];
    void change("order", () => reorder({ orderedIds, expectedOrder: ids }));
  }
  return (
    <div className="rq-reflect mx-auto max-w-2xl">
      <PageHeader
        title="Rituals"
        eyebrow={format(parseISO(today), "EEEE, MMMM d")}
        action={
          <Link className="rq-text-link min-h-11" href={"/calendar?view=rituals&date=" + today}>
            View history <ArrowUpRight />
          </Link>
        }
      />
      {!userId || !rituals || log === undefined ? (
        <Skeleton className="w-full h-52" />
      ) : (
        <BentoCard className="rq-rituals">
          {size > 0 ? (
            <div>
              <div className="flex gap-4 items-center justify-between mb-3">
                <h2 aria-live="polite">
                  {count === size ? "All " + count + " complete" : count + " of " + size + " complete"}
                </h2>
                <Pressable
                  className="rq-text-link min-h-11"
                  disabled={!!pending}
                  onClick={() => {
                    manage(!managing);
                    select(null);
                    fail("");
                  }}
                >
                  {managing ? "Done" : "Manage"}
                </Pressable>
              </div>
              <Meter value={count} max={size} label="Rituals completed" height={6} />
              <div className="mt-4 divide-y divide-border">
                {rituals.map((r, i) => {
                  const done = complete.has(r._id);
                  const field = edit?.id === r._id ? edit : null;
                  return (
                    <div key={r._id}>
                      {!managing ? (
                        <Pressable
                          type="button"
                          className="rq-ritual"
                          aria-pressed={done}
                          disabled={!!pending}
                          aria-busy={pending === r._id}
                          onClick={() =>
                            change(r._id, () =>
                              toggle({ userId, date: today, ritualId: r._id, completed: !done }),
                            )
                          }
                        >
                          <span className="rq-ritual-check">{done && <Check size={16} />}</span>
                          {r.title}
                        </Pressable>
                      ) : field ? (
                        <Form
                          className="rq-entry grid gap-2 py-3"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!field.value.trim()) return;
                            void change(
                              r._id,
                              () =>
                                update({ ritualId: r._id, title: field.value, expectedTitle: field.before }),
                              () => select(null),
                            );
                          }}
                        >
                          <label>
                            Ritual name
                            <Input
                              autoFocus
                              required
                              value={field.value}
                              onChange={(e) => select({ ...field, value: e.target.value })}
                            />
                          </label>
                          {field.before !== r.title && <p role="alert">Updated elsewhere · {r.title}</p>}
                          <div className="flex gap-3 justify-end">
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={!!pending}
                              onClick={() => select(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              disabled={!!pending || !field.value.trim() || field.before !== r.title}
                            >
                              Save name
                            </Button>
                          </div>
                        </Form>
                      ) : (
                        <div className="rq-ritual-manage">
                          <span>{r.title}</span>
                          <div className="flex items-center">
                            <Pressable
                              className="rq-icon"
                              aria-label={"Move " + r.title + " up"}
                              onClick={() => move(i, i - 1)}
                              disabled={i === 0 || !!pending || !!edit}
                            >
                              <ArrowUp />
                            </Pressable>
                            <Pressable
                              className="rq-icon"
                              aria-label={"Move " + r.title + " down"}
                              onClick={() => move(i, i + 1)}
                              disabled={i === size - 1 || !!pending || !!edit}
                            >
                              <ArrowDown />
                            </Pressable>
                            <Pressable
                              className="rq-icon"
                              aria-label={"Rename " + r.title}
                              disabled={!!pending || !!edit}
                              onClick={() => select({ id: r._id, before: r.title, value: r.title })}
                            >
                              <Pencil />
                            </Pressable>
                            <Confirm
                              title="Remove this ritual?"
                              label={"Remove " + r.title}
                              action="Remove ritual"
                              className="rq-icon"
                              disabled={!!pending || !!edit}
                              detail={
                                "“" +
                                r.title +
                                "” will be removed from your daily list. Past check-ins stay on your calendar."
                              }
                              onConfirm={async () => {
                                await remove({ ritualId: r._id, expectedTitle: r.title });
                                if (size === 1) manage(false);
                                toast.success("Ritual removed.");
                              }}
                            >
                              <Trash2 />
                            </Confirm>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <h2>What would you like to do each day?</h2>
          )}
          <Form
            className="rq-entry rq-practice-new"
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim()) return;
              void change(
                "new",
                () => add({ userId, title: title.trim() }),
                () => {
                  type("");
                  toast.success("Ritual added.");
                },
              );
            }}
          >
            <Input
              required
              disabled={pending === "new"}
              value={title}
              maxLength={240}
              aria-label="New ritual"
              onChange={(e) => type(e.target.value)}
              placeholder="Read for 15 minutes"
            />
            <Button type="submit" disabled={!title.trim() || !!pending}>
              <Plus size={16} />
              {pending === "new" ? "Adding…" : "Add"}
            </Button>
          </Form>
          {problem && (
            <p role="alert" className="mt-3 text-sm">
              {problem}
            </p>
          )}
        </BentoCard>
      )}
    </div>
  );
}
