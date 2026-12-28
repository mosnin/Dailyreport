"use client";

import { useState } from "react";
import { ReportEditor, type DailyReportResponses } from "@/components/reports/DailyReportForm";

const example = {
  dayActivity:
    "I wrote the research outline before checking email. Walking after lunch helped me come back with a clearer question about the model.",
  tomorrowPlan: "Use the first hour to test the demand estimate against a case with limited supply.",
};
export function ReportExample({ ready }: { ready: boolean }) {
  const [saved, save] = useState<DailyReportResponses>();
  const [editing, edit] = useState(true);
  const report = saved ?? example;
  return (
    <>
      <div className="q-between flex-wrap">
        <h3>Daily report</h3>
        <button className="q-link" onClick={() => edit(!editing)}>
          {editing ? "Cancel" : "Try the report editor"}
        </button>
      </div>
      {editing ? (
        <div className="mt-5">
          <p className="mb-4" role="status">
            {ready
              ? "Try this report without signing in. Refreshing resets your edits. Sign in to save your own report."
              : "Loading the sample editor…"}
          </p>
          <ReportEditor
            initialResponses={report}
            save={(r) => {
              save(r);
              edit(false);
            }}
            preview
          />
        </div>
      ) : (
        <>
          <p className="q-label">How did you spend today?</p>
          <p>{report.dayActivity}</p>
          {saved?.peopleMetToday.map((person) => (
            <p key={person.id}>
              {person.name} {person.notes}
            </p>
          ))}
          {saved?.dailyGoals.map((g, i) => (
            <p key={i}>{g}</p>
          ))}
          {saved?.emotionalDrain && (
            <>
              <p className="q-label">Energy</p>
              <p>{saved.emotionalDrain}</p>
            </>
          )}
          {saved?.problemsToSolve.map((p) => (
            <p key={p.id}>
              {p.title} {p.solutions}
            </p>
          ))}
          {saved?.problemsSolvedToday.map((g, i) => (
            <p key={i}>{g}</p>
          ))}
          {saved?.didAffirmations != null && (
            <p>Personal practice {saved.didAffirmations ? "completed" : "skipped"}</p>
          )}
          {saved?.additionalQuestions.map((q) => (
            <div key={q.id}>
              <p className="q-label">{q.title}</p>
              <p>{q.answer}</p>
            </div>
          ))}
          <p className="q-label">What will you do tomorrow?</p>
          <p>{report.tomorrowPlan}</p>
          {saved && (
            <button type="button" className="q-link mt-4" onClick={() => save(undefined)}>
              Restore example
            </button>
          )}
        </>
      )}
    </>
  );
}
