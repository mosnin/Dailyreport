"use client";
import { ModalPanel } from "@/components/ui/dialog";
import { Input } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import { optionalIds, optionalLabels, type ReportOptions, defaultReport } from "@/lib/reflection";

export function ReportSettings({
  value,
  update,
  close,
  preview,
}: {
  value: ReportOptions;
  update: (options: ReportOptions) => void;
  close: () => void;
  preview?: boolean;
}) {
  const [options, set] = useState(value);
  const [question, edit] = useState("");
  function add() {
    if (!question.trim()) return;
    set({
      ...options,
      questions: [...options.questions, { id: crypto.randomUUID(), title: question.trim() }],
    });
    edit("");
  }
  return (
    <ModalPanel className="quest-editor" title="Customize report" close={close}>
      <section>
        <div className="q-between">
          <h2>Customize report</h2>
          <Pressable type="button" onClick={close}>
            Close
          </Pressable>
        </div>
        <p>
          {preview
            ? "Changes last until you reload."
            : "These settings apply in this browser."}{" "}
          Questions you’ve answered stay visible.
        </p>
        <div className="q-actions flex-wrap">
          <Pressable type="button" className="q-layout" onClick={() => set({ ...options, hidden: optionalIds })}>
            Essentials
          </Pressable>
          <Pressable type="button" className="q-layout" onClick={() => set({ ...options, hidden: [] })}>
            All 7 questions
          </Pressable>
        </div>
        <h3>Optional questions</h3>
        {optionalLabels.map((text, i) => (
          <label key={text}>
            <Input
              type="checkbox"
              checked={!options.hidden.includes(i + 2)}
              onChange={(e) =>
                set({
                  ...options,
                  hidden: e.target.checked
                    ? options.hidden.filter((k) => k !== i + 2)
                    : [...options.hidden, i + 2],
                })
              }
            />
            {text}
          </label>
        ))}
        <h3>Personal questions</h3>
        {options.questions.map((q) => (
          <div key={q.id} className="quest-setting">
            <span className="text-sm flex-1 wrap-anywhere">{q.title}</span>
            <Pressable
              type="button"
              aria-label={`Remove question “${q.title}”`}
              className="text-primary text-sm"
              onClick={() =>
                set({ ...options, questions: options.questions.filter((other) => other.id !== q.id) })
              }
            >
              Remove
            </Pressable>
          </div>
        ))}
        <div className="flex gap-2 mt-3">
          <Input
            type="text"
            maxLength={240}
            value={question}
            aria-label="New report question"
            placeholder="What surprised me today?"
            className="flex-1 min-w-0 border border-white/15 rounded-xl px-3 py-2 text-sm"
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <Pressable type="button" disabled={!question.trim()} className="q-layout" onClick={add}>
            Add
          </Pressable>
        </div>
        <footer className="q-between">
          <Pressable
            type="button"
            onClick={() => {
              set(defaultReport);
              edit("");
            }}
          >
            Reset layout
          </Pressable>
          <Pressable
            type="button"
            className="q-action"
            onClick={() =>
              update(
                question.trim()
                  ? {
                      ...options,
                      questions: [...options.questions, { id: crypto.randomUUID(), title: question.trim() }],
                    }
                  : options,
              )
            }
          >
            Apply questions
          </Pressable>
        </footer>
      </section>
    </ModalPanel>
  );
}
