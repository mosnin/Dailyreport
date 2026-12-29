"use client";
import { useState } from "react";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useMutation } from "@/lib/report-hooks";
import { phases, type GoalOption } from "@/lib/practice";
import { Button } from "@/components/ui/button";
import { Form, Input, Picker, Textarea } from "@/components/ui/fields";
import { Segments } from "@/components/ui/segments";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/notifications";
import { GoalPicker } from "@/components/goals/GoalLinks";

type Project = Doc<"projects">;
type Practice = Doc<"growthItems">;
type Props = {
  userId: Id<"users">;
  goals?: GoalOption[];
  close: () => void;
  saved?: (status:string)=>void;
} & ({ kind: "project"; item?: Project } | { kind: "growth"; item?: Practice });
const types = [
  { value: "skill", label: "Skill" },
  { value: "fear", label: "Fear" },
] as const;
const states = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "achieved", label: "Achieved" },
] as const;

export function Completion({ value, onChange }: { value: string; onChange: (n: string) => void }) {
  return (
    <div className="rq-plan-number">
      <label>
        Progress (%)
        <Input
          required
          type="number"
          inputMode="decimal"
          min="0"
          max="100"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <Input
        aria-label="Adjust progress"
        type="range"
        min={0}
        max={100}
        step={1}
        value={Number(value)}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function PlanEditor(props: Props) {
  const { item, userId, goals, close } = props;
  const project = props.kind === "project";
  const [type, setType] = useState<Practice["type"]>(
    props.kind === "growth" && props.item ? props.item.type : "skill",
  );
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [date, setDate] = useState(
    (props.kind === "project" ? props.item?.dueDate : props.item?.targetDate) ?? "",
  );
  const [goal, choose] = useState<string>(item?.linkedGoalId ?? "");
  const [status, change] = useState(item?.status ?? (project ? "planning" : "active"));
  const [progress, move] = useState(String(item?.progress ?? 0));
  const [version, review] = useState(item?.updatedAt);
  const [saving, wait] = useState(false);
  const [failed, fail] = useState(false);
  const create = useMutation(api.projects.create);
  const edit = useMutation(api.projects.update);
  const add = useMutation(api.growth.add);
  const update = useMutation(api.growth.update);
  const done = project ? "done" : "achieved";
  const stale = !!item && version !== item.updatedAt;
  const kind = project ? "project" : type;
  const showProgress = !!item || project;
  function setProgress(n: string) {
    move(n);
    if (Number(n) === 100) change(done);
    else if (status === done || (status === "planning" && Number(n) > 0)) change("active");
  }
  function setStatus(next: string) {
    change(next);
    if (next === done) move("100");
    else if (Number(progress) === 100) move("");
  }
  const common = { title: title.trim(), description: description.trim() };
  const linkedGoalId = goals?.find((g) => g._id === goal)?._id;
  const missingGoal = Boolean(goal && !linkedGoalId && goal !== item?.linkedGoalId);
  const patch = {
    ...common,
    progress: Number(progress),
    expectedUpdatedAt: version,
    ...(goal === item?.linkedGoalId ? {} : { linkedGoalId: linkedGoalId ?? null }),
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || stale || !common.title || missingGoal) return;
    wait(true);
    fail(false);
    try {
      if (props.kind === "project") {
        if (props.item) await edit({ projectId: props.item._id, ...patch, status, dueDate: date });
        else
          await create({
            userId,
            ...common,
            status,
            progress: Number(progress),
            dueDate: date,
            linkedGoalId,
          });
      } else {
        if (props.item) {
          const choice = states.find((s) => s.value === status)?.value;
          await update({ id: props.item._id, ...patch, status: choice, targetDate: date });
        } else await add({ userId, ...common, type, targetDate: date, linkedGoalId });
      }
      toast.success(
        item
          ? "Changes saved."
          : project
            ? "Project created."
            : type === "skill"
              ? "Skill added."
              : "Fear added.",
      );
      props.saved?.(status);
      close();
    } catch {
      fail(true);
      wait(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      <DialogContent className="rq-plan-dialog" showCloseButton={!saving}>
        <DialogTitle className="text-xl font-semibold">
          {item ? "Edit " + kind : project ? "New project" : "Add a skill or fear"}
        </DialogTitle>
        <Form onSubmit={submit} className="rq-entry rq-plan-entry">
          <fieldset disabled={saving} className="grid gap-4">
            {!project && !item && (
              <Segments label="Practice type" value={type} options={types} onChange={setType} />
            )}
            <label>
              {project ? "Project name" : type === "skill" ? "Skill" : "Fear"}
              <Input
                required
                autoFocus
                maxLength={220}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  project
                    ? "Build a field guide"
                    : type === "skill"
                      ? "Read scientific papers"
                      : "Speaking to a group"
                }
              />
            </label>
            <label>
              {project ? "What will you deliver?" : "How will you know you’re improving?"}
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={4000}
              />
            </label>
            <div className="rq-plan-meta">
              <label>
                {project ? "Due date" : "Target date"}
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              {showProgress && (
                <label>
                  Status
                  <Picker value={status} onChange={(e) => setStatus(e.target.value)}>
                    {!(project ? phases : states).some((s) => s.value === status) && (
                      <option value={status}>{status}</option>
                    )}
                    {(project ? phases : states).map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Picker>
                </label>
              )}
            </div>
            <GoalPicker selected={goal} options={goals} change={choose} />
            {missingGoal && goals && <p role="alert">This goal is unavailable. Choose another goal or select No goal.</p>}
            {showProgress && <Completion value={progress} onChange={setProgress} />}
            {stale && item ? (
              <div role="alert" className="rq-conflict">
                <p>
                  Updated elsewhere · {item.title} · {(project ? phases : states).find((s) => s.value === item.status)?.label ?? item.status} · {item.progress}%
                </p>
                {item.description && <p>{item.description}</p>}
                <p>Saving your draft will replace these details. Cancel to keep the saved version.</p>
                <Button variant="secondary" type="button" onClick={() => review(item.updatedAt)}>
                  Keep editing my version
                </Button>
              </div>
            ) : failed ? (
              <p role="alert">We couldn’t confirm the save. Your edits are still here.</p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !common.title || stale || missingGoal}>
                {saving ? "Saving…" : item ? "Save changes" : project ? "Create project" : "Add " + kind}
              </Button>
            </div>
          </fieldset>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
