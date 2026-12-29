"use client";

import { useRef, useState } from "react";
import type { Doc } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useMutation, useQuery } from "@/lib/report-hooks";
import { Form, Input, Textarea } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { BookOpen, PenLine, Plus, X } from "@/components/icons";
import { todayString } from "@/lib/utils";
import { saveStudy, readStudy, studyKey, forgetStudy, type StudyDraft } from "@/lib/study-draft";
import { toast } from "@/components/ui/notifications";
import ReactMarkdown from "react-markdown";

export function ReadingText({ text }: { text: string }) {
  return <div className="iq-prose">
    <ReactMarkdown skipHtml allowedElements={["p", "h1", "h2", "h3", "h4", "ul", "ol", "li", "a", "blockquote",
      "em", "strong", "pre", "code", "br", "hr"]}
      components={{
        h1: ({children}) => <h3>{children}</h3>,
        h2: ({children}) => <h3>{children}</h3>,
        a: ({ children, href }) => href && /^https?:\/\//i.test(href)
          ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          : <>{children}</>,
      }}
    >{text}</ReactMarkdown>
  </div>;
}

type Entry = Doc<"educationLogs">;

export function Notebook({ nodeId, title }: { nodeId: string; title: string }) {
  const { convexUserId } = useConvexUser();
  const log = useMutation(api.education.log);
  const revise = useMutation(api.education.reviseNote);
  const [editing, edit] = useState<Entry | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, error] = useState("");
  const [seed, restore] = useState<StudyDraft|null>(null);
  const [draftStatus, status] = useState("");
  const [cursors, setCursors] = useState<number[]>([]);
  const [page, setPage] = useState(0);
  const before = page ? cursors[page - 1] : undefined;
  const records = useQuery(api.education.notesForTopic, convexUserId ? {
    userId: convexUserId, topicId: nodeId, ...(before ? { before } : {}),
  } : "skip");
  const editor = useRef<HTMLTextAreaElement>(null);
  const original = editing && editing !== "new" ? editing : null;

  function draftKey(item:Entry | "new" | null) {
    return studyKey(convexUserId ?? undefined, nodeId, item && item !== "new" ? "note-"+item._id : "note",
      item && item !== "new" ? item.editedAt ?? item.createdAt : undefined);
  }
  function remember(e:React.FormEvent<HTMLFormElement>) {
    const fields = new FormData(e.currentTarget);
    const kept = saveStudy(draftKey(editing), {
      text:String(fields.get("text") || ""), minutes:String(fields.get("minutes") || ""), source:String(fields.get("source") || ""),
    });
    status(kept ? "Draft in this tab." : "Draft recovery unavailable. Keep this page open.");
  }

  function start(item: Entry | "new" | null) {
    const prior=item && readStudy(draftKey(item));
    restore(prior);
    status(prior ? "Draft restored in this tab." : "");
    edit(item);
    error("");
    if (item) requestAnimationFrame(() => editor.current?.focus());
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!convexUserId || busy) return;
    const fields = new FormData(e.currentTarget);
    const whatLearned = String(fields.get("text") || "").trim();
    const notes = String(fields.get("source") || "").trim();
    const minutes = Number(fields.get("minutes"));
    if (!whatLearned) return error("Write what you learned before saving.");
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return error("Enter between 1 and 1,440 minutes.");
    error("");
    setBusy(true);
    try {
      if (original) {
        await revise({ id: original._id, expected: original.editedAt ?? original.createdAt, whatLearned, notes, minutes });
      } else {
        await log({ userId: convexUserId, date: todayString(), topicId: nodeId, skill: title, whatLearned, notes, minutes });
        setPage(0);
        setCursors([]);
      }
      forgetStudy(draftKey(editing));
      start(null);
      toast.success(original ? "Note updated." : "Note saved to your study log.");
    } catch {
      error("Couldn’t save the note. Keep your text here and check your connection or reopen the latest version.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="iq-notebook" aria-label="Personal notes">
    <div className="iq-heading">
      <h2><BookOpen />My notes</h2>
      {!editing && <Pressable disabled={!convexUserId} className="iq-link" onClick={() => start("new")}><Plus />Add note</Pressable>}
    </div>
    {editing && <Form className="iq-entry" onChange={remember} onSubmit={save} key={original?._id ?? "draft"}>
      <label>What did you learn?
        <Textarea rows={4} required maxLength={6000} defaultValue={seed?.text ?? original?.whatLearned}
          placeholder="Explain it in your own words…" name="text" ref={editor} />
      </label>
      <div className="iq-source">
        <label>Source <span>(optional)</span><Input name="source" defaultValue={seed?.source ?? original?.notes}
          placeholder="Book, paper or URL" maxLength={600} /></label>
        <label>Minutes<Input name="minutes" inputMode="numeric" required min={1} max={1440} type="number"
          defaultValue={seed?.minutes ?? original?.minutes} /></label>
      </div>
      {draftStatus && <small role="status">{draftStatus}</small>}
      {problem && <p role="alert">{problem}</p>}
      <div className="iq-actions">
        <Pressable type="submit" className="primary" disabled={busy}>{busy ? "Saving…" : "Save note"}</Pressable>
        <Pressable type="button" className="iq-link" onClick={() => start(null)} disabled={busy}><X />Close</Pressable>
        {draftStatus && <Pressable type="button" className="iq-link" disabled={busy} onClick={() => {forgetStudy(draftKey(editing)); start(null);}}>Discard draft</Pressable>}
      </div>
    </Form>}
    {records === undefined && <p role="status">Loading notes…</p>}
    {!editing && records && !records.items.length && <p>No notes on this page yet.</p>}
    {records?.items.map(item => <article key={item._id} className="iq-note">
      <header>
        <span>{new Date(item.date + "T12:00:00").toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" })}
          {" · "}{item.minutes} min{item.editedAt ? " · Edited" : ""}</span>
        <Pressable disabled={!!editing} aria-label="Edit note" title="Edit note" onClick={() => start(item)}><PenLine /></Pressable>
      </header>
      <ReadingText text={item.whatLearned ?? ""} />
      {item.notes && <footer><ReadingText text={item.notes} /></footer>}
    </article>)}
    <div className="iq-actions">
      {page > 0 && <Pressable className="iq-link" onClick={() => setPage(page - 1)}>Newer notes</Pressable>}
      {records?.more && <Pressable className="iq-link" onClick={() => {
        setCursors([...cursors.slice(0, page), records.items[records.items.length - 1]._creationTime]);
        setPage(page + 1);
      }}>Older notes</Pressable>}
    </div>
  </section>;
}
