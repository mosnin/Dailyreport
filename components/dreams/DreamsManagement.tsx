"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@/lib/report-hooks";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Picker, Textarea } from "@/components/ui/fields";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Confirm } from "@/components/ui/confirm";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { Check, Pencil, Play, Plus, Trash2 } from "@/components/icons";
import { BentoCard } from "@/components/bento/BentoCard";

type Vision = Doc<"dreams">;
const categories = {
  health: ["Health", "Finish a trail run with a steady stride."],
  relationships: ["Relationships", "Share a meal with my family every Sunday."],
  financial: ["Finances", "Save enough to take a semester off."],
  other: ["Other", "Present my first research paper."],
};
type Category = Vision["category"];
type Editor = { userId: Id<"users">; initial?: Vision; close?: () => void; stale?: boolean };

function EditorForm({ userId, initial, close, stale }: Editor) {
  const [title, type] = useState(initial?.title ?? "");
  const [category, choose] = useState<Category>(initial?.category ?? "other");
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const add = useMutation(api.dreams.add);
  const update = useMutation(api.dreams.updateTitle);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy || stale) return;
    wait(true);
    fail(false);
    try {
      if (initial)
        await update({
          dreamId: initial._id,
          expectedTitle: initial.title,
          expectedCategory: initial.category,
          title,
          category,
        });
      else await add({ userId, category, title });
      type("");
      close?.();
      toast.success(initial ? "Vision updated." : "Vision saved.");
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <Form className="rq-entry grid gap-4" onSubmit={submit}>
      <label>
        What moment do you want to rehearse?
        <Textarea
          name="vision"
          disabled={busy}
          value={title}
          rows={3}
          onChange={(e) => type(e.target.value)}
          autoFocus={!!close}
          required
          placeholder={categories[category][1]}
        />
      </label>
      <label>
        Area
        <Picker value={category} onChange={(e) => choose(e.target.value as Category)} disabled={busy}>
          {Object.entries(categories).map(([k, [label]]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Picker>
      </label>
      {stale ? (
        <p role="alert">This vision changed elsewhere. Reopen it to edit the latest version.</p>
      ) : error ? (
        <p role="alert">We couldn’t confirm the save. Check your visions before trying again.</p>
      ) : null}
      <div className="flex gap-3 justify-end">
        {close && (
          <Button type="button" variant="secondary" onClick={close} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={!title.trim() || busy || stale}>
          {busy ? "Saving…" : initial ? "Save changes" : "Save vision"}
        </Button>
      </div>
    </Form>
  );
}

type ManagementProps = {
  userId: Id<"users">;
  completed: Set<string>;
  open: (item: Vision) => void;
};

export function DreamsManagement({ userId, completed, open }: ManagementProps) {
  const items = useQuery(api.dreams.list, { userId });
  const remove = useMutation(api.dreams.remove);
  const [editor, edit] = useState<Vision | "new" | null>(null);
  const initial = editor && editor !== "new" ? editor : undefined;
  const current = initial ? items?.find((row) => row._id === initial._id) : undefined;
  const changed = !!initial && (initial.title !== current?.title || initial.category !== current?.category);
  if (!items) return <Skeleton className="h-56 w-full" />;
  return (
    <>
      <BentoCard className="rq-visions">
        <div className="flex items-center justify-between gap-3">
          <h2>{items.length ? "Your visions" : "One minute of practice"}</h2>
          {!!items.length && (
            <Button onClick={() => edit("new")} variant="secondary">
              <Plus size={16} />
              Add vision
            </Button>
          )}
        </div>
        {!items.length ? (
          <div className="grid gap-5">
            <p>Save a moment you want to rehearse. Each practice has a one-minute timer.</p>
            <EditorForm userId={userId} />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const done = completed.has(item._id);
              const name = item.title.slice(0, 60);
              return (
                <li key={item._id}>
                  <div className="flex items-center gap-1">
                    <span className="mr-auto text-sm text-muted-foreground">
                      {categories[item.category][0]}
                    </span>
                    <Pressable className="rq-icon" aria-label={"Edit " + name} onClick={() => edit(item)}>
                      <Pencil />
                    </Pressable>
                    <Confirm
                      label={"Remove " + name}
                      action="Remove vision"
                      title="Remove this vision?"
                      detail="This permanently removes your vision. Completed sessions stay on your calendar."
                      onConfirm={async () => {
                        await remove({ dreamId: item._id, expectedTitle: item.title });
                        toast.success("Vision removed.");
                      }}
                      className="rq-icon"
                    >
                      <Trash2 />
                    </Confirm>
                  </div>
                  <h3>{item.title}</h3>
                  <div className="flex items-center gap-3 flex-wrap">
                    <Pressable className="rq-text-link min-h-11" onClick={() => open(item)}>
                      <Play />
                      {done ? "Practice again" : "Practice for 1 min"}
                    </Pressable>
                    {done && (
                      <span className="text-sm flex items-center gap-2 text-muted-foreground">
                        <Check size={15} />
                        Done today
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </BentoCard>
      {editor && (
        <Dialog
          open
          onOpenChange={(o) => {
            if (!o) edit(null);
          }}
        >
          <DialogContent className="rq-round rq-vision-editor">
            <DialogTitle>{initial ? "Edit vision" : "Add a vision"}</DialogTitle>
            <EditorForm userId={userId} initial={initial} stale={changed} close={() => edit(null)} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
