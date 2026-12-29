"use client";

import { MotionButton } from "@/components/ui/motion";

import { Input, Form } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { Plus, Trash2, Pencil, Check, X } from "@/components/icons";
import { motion, AnimatePresence } from "motion/react";
import { fadeUp, listVariants, itemVariants, itemExitVariants } from "@/lib/motion";

type DreamCategory = "financial" | "health" | "relationships" | "other";

const CATEGORY_META: Record<DreamCategory, {
  label: string;
  color: string;
  ring: string;
  dot: string;
  placeholder: string;
}> = {
  financial: {
    label: "Financial",
    color: "text-primary dark:text-primary",
    ring: "focus:ring-primary/30",
    dot: "bg-primary",
    placeholder: "e.g. Worth multiple millions, own my dream home…",
  },
  health: {
    label: "Health",
    color: "text-neutral-300 dark:text-neutral-300",
    ring: "focus:ring-neutral-300/30",
    dot: "bg-neutral-300",
    placeholder: "e.g. Feel vibrant every day, run a marathon…",
  },
  relationships: {
    label: "Relationships",
    color: "text-neutral-200 dark:text-neutral-200",
    ring: "focus:ring-neutral-200/30",
    dot: "bg-neutral-200",
    placeholder: "e.g. Deep friendships, a loving family…",
  },
  other: {
    label: "Other",
    color: "text-primary dark:text-primary",
    ring: "focus:ring-primary/30",
    dot: "bg-primary",
    placeholder: "e.g. Travel the world, leave a lasting legacy…",
  },
};

const CATEGORIES: DreamCategory[] = ["financial", "health", "relationships", "other"];

// ── Single dream row ─────────────────────────────────────────────────────────

function DreamRow({
  dream,
  category,
  onRemove,
  onUpdate,
}: {
  dream: { _id: Id<"dreams">; title: string };
  category: DreamCategory;
  onRemove: () => void;
  onUpdate: (title: string) => void;
}) {
  const meta = CATEGORY_META[category];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(dream.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function commit() {
    const t = draft.trim();
    if (t && t !== dream.title) onUpdate(t);
    else setDraft(dream.title);
    setEditing(false);
  }

  return (
    <motion.div
      variants={itemExitVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      layout
      className="group flex items-start gap-2 py-1.5 px-1 rounded-lg hover:bg-muted/40 transition-colors"
    >
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0 mt-2", meta.dot)} />
      {editing ? (
        <div className="flex-1 flex items-center gap-1.5">
          <Input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") { setDraft(dream.title); setEditing(false); }
            }}
            className="flex-1 text-sm bg-transparent border-b border-primary focus:outline-none pb-0.5"
          />
          <Pressable onClick={commit} className="text-primary hover:text-primary">
            <Check className="w-3.5 h-3.5" />
          </Pressable>
          <Pressable onClick={() => { setDraft(dream.title); setEditing(false); }} className="text-muted-foreground hover:text-foreground">
            <X className="w-3.5 h-3.5" />
          </Pressable>
        </div>
      ) : (
        <span
          onDoubleClick={() => setEditing(true)}
          className="flex-1 text-sm leading-snug cursor-default select-none"
        >
          {dream.title}
        </span>
      )}
      {!editing && (
        <div className="shrink-0 flex items-center gap-1 opacity-60 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
          <MotionButton whileTap={{ scale: 0.85 }} onClick={() => setEditing(true)} className="p-0.5 text-muted-foreground hover:text-foreground">
            <Pencil className="w-3 h-3" />
          </MotionButton>
          <MotionButton whileTap={{ scale: 0.85 }} onClick={onRemove} className="p-0.5 text-muted-foreground hover:text-destructive">
            <Trash2 className="w-3 h-3" />
          </MotionButton>
        </div>
      )}
    </motion.div>
  );
}

// ── Category card ────────────────────────────────────────────────────────────

function DreamCategoryCard({
  category,
  dreams,
  onAdd,
  onRemove,
  onUpdate,
}: {
  category: DreamCategory;
  dreams: Array<{ _id: Id<"dreams">; title: string }>;
  onAdd: (title: string) => void;
  onRemove: (id: Id<"dreams">) => void;
  onUpdate: (id: Id<"dreams">, title: string) => void;
}) {
  const meta = CATEGORY_META[category];
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const t = newTitle.trim();
    if (!t) return;
    onAdd(t);
    setNewTitle("");
    inputRef.current?.focus();
  }

  return (
    <motion.div variants={itemVariants} className="rounded-2xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
        <h3 className={cn("text-sm font-semibold", meta.color)}>{meta.label}</h3>
        {dreams.length > 0 && (
          <span className="ml-auto text-xs text-muted-foreground">{dreams.length}</span>
        )}
      </div>

      <div className="space-y-0.5 min-h-[20px]">
        {dreams.length === 0 && !adding && (
          <p className="text-xs text-muted-foreground/60 italic">No {meta.label.toLowerCase()} dreams yet.</p>
        )}
        <AnimatePresence mode="popLayout">
          {dreams.map((d) => (
            <DreamRow
              key={d._id}
              dream={d}
              category={category}
              onRemove={() => onRemove(d._id)}
              onUpdate={(title) => onUpdate(d._id, title)}
            />
          ))}
        </AnimatePresence>
      </div>

      {adding ? (
        <Form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onBlur={() => { if (!newTitle.trim()) setAdding(false); }}
            onKeyDown={(e) => { if (e.key === "Escape") { setAdding(false); setNewTitle(""); } }}
            placeholder={meta.placeholder}
            className={cn(
              "flex-1 text-sm bg-transparent border-b border-primary focus:outline-none pb-1 placeholder:text-muted-foreground/50",
              meta.ring
            )}
          />
          <Pressable
            type="submit"
            disabled={!newTitle.trim()}
            className="text-xs font-medium text-primary disabled:opacity-40"
          >
            Add
          </Pressable>
        </Form>
      ) : (
        <MotionButton
          whileTap={{ scale: 0.97 }}
          onClick={() => setAdding(true)}
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium transition-colors",
            meta.color,
            "opacity-60 hover:opacity-100"
          )}
        >
          <Plus className="w-3.5 h-3.5" />
          Add dream
        </MotionButton>
      )}
    </motion.div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export function DreamsManagement({ userId }: { userId: Id<"users"> }) {
  const all = useQuery(api.dreams.list, { userId });
  const addDream = useMutation(api.dreams.add);
  const removeDream = useMutation(api.dreams.remove);
  const updateTitle = useMutation(api.dreams.updateTitle);

  if (all === undefined) return null;
  if (all === null) return null;

  const byCategory = CATEGORIES.reduce<Record<DreamCategory, typeof all>>((acc, cat) => {
    acc[cat] = (all ?? []).filter((d) => d.category === cat);
    return acc;
  }, {} as Record<DreamCategory, typeof all>);

  return (
    <div className="space-y-4">
      <motion.div {...fadeUp(0)}>
        <h2 className="font-heading text-[1.9rem] font-semibold tracking-tight leading-tight">My Dreams</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Your big life visions - the foundation everything else is built on.
        </p>
      </motion.div>
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        initial="hidden"
        animate="visible"
        variants={listVariants}
      >
        {CATEGORIES.map((cat) => (
          <DreamCategoryCard
            key={cat}
            category={cat}
            dreams={byCategory[cat]}
            onAdd={(title) => addDream({ userId, category: cat, title })}
            onRemove={(dreamId) => removeDream({ dreamId })}
            onUpdate={(dreamId, title) => updateTitle({ dreamId, title })}
          />
        ))}
      </motion.div>
    </div>
  );
}
