"use client";
import { useRef, useState, useEffect } from "react";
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
  const modal = useRef<HTMLDialogElement>(null);
  const [options, set] = useState(value);
  const [question, edit] = useState("");
  useEffect(() => {
    const ref = modal.current!;
    ref.showModal();
    return () => ref.close();
  }, []);
  function add() {
    if (!question.trim()) return;
    set({
      ...options,
      questions: [...options.questions, { id: crypto.randomUUID(), title: question.trim() }],
    });
    edit("");
  }
  return (
    <dialog
      ref={modal}
      className="quest-editor"
      aria-label="Customize report"
      onCancel={close}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
    >
      <section>
        <div className="q-between">
          <h2>Customize report</h2>
          <button type="button" onClick={close}>
            Close
          </button>
        </div>
        <p>
          {preview
            ? "Changes in the sample reset on refresh."
            : "This question list is saved in this browser. Your answers are saved with each submitted report."}{" "}
          Today and tomorrow are always included. Questions with answers stay visible.
        </p>
        <div className="q-actions flex-wrap">
          <button type="button" className="q-layout" onClick={() => set({ ...options, hidden: optionalIds })}>
            Essentials
          </button>
          <button type="button" className="q-layout" onClick={() => set({ ...options, hidden: [] })}>
            All seven
          </button>
        </div>
        <h3>Optional questions</h3>
        {optionalLabels.map((text, i) => (
          <label key={text}>
            <input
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
        <h3>Your own questions</h3>
        {options.questions.map((q) => (
          <div key={q.id} className="quest-setting">
            <span className="text-sm flex-1 wrap-anywhere">{q.title}</span>
            <button
              type="button"
              className="text-primary text-sm"
              onClick={() =>
                set({ ...options, questions: options.questions.filter((other) => other.id !== q.id) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <div className="flex gap-2 mt-3">
          <input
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
          <button type="button" disabled={!question.trim()} className="q-layout" onClick={add}>
            Add
          </button>
        </div>
        <footer className="q-between">
          <button
            type="button"
            onClick={() => {
              set(defaultReport);
              edit("");
            }}
          >
            Reset
          </button>
          <button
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
          </button>
        </footer>
      </section>
    </dialog>
  );
}
