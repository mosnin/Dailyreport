import { test } from "node:test";
import assert from "node:assert/strict";
import { blankTracker, newField, nextKey, normalizeDraft, validationIssue } from "../lib/trackerDesign.ts";
import { TRACKER_TEMPLATES } from "../lib/trackerTemplates.ts";
import { lifeScore, scoreWindow, weightLabel, scoreField } from "../lib/trackers.ts";
import { readReportOptions, mergeQuestions, customResponses } from "../lib/reflection.ts";
import { learningItems } from "../components/workspace/learning.ts";

test("layout can hide only the optional prompts, historical extra questions survive", () => {
  const answered = { id: "a", title: "What surprised you?", answer: "A question" };
  assert.deepEqual(readReportOptions({ hidden: [1, 2, 3, 3, 7, 8], questions: [answered, {}] }), {
    focus: false,
    hidden: [2, 3],
    questions: [answered],
  });
  assert.deepEqual(mergeQuestions([], [answered]), [answered]);
  assert.deepEqual(mergeQuestions([{ id: "a", title: "Newer" }], [answered]), [answered]);
  assert.deepEqual(mergeQuestions([], [{ ...answered, answer: "" }]), []);
  assert.deepEqual(customResponses([answered, {}, 42]), [answered]);
});
test("tracker templates remain editable, and score ratios are preserved", () => {
  for (const original of TRACKER_TEMPLATES) {
    assert.equal(validationIssue(original, original), "", original.name);
    const normalized = normalizeDraft(original);
    const scored = normalized.fields.reduce((sum, f) => sum + f.weight, 0);
    assert.ok(Math.abs(scored - 1) < 1e-10 || scored === 0);
    assert.deepEqual(
      original.fields.map((f) => f.key),
      normalized.fields.map((f) => f.key),
    );
  }
});
test("draft design validates names, targets and preserves historical types", () => {
  const t = blankTracker();
  assert.match(validationIssue(t), /name/);
  t.name = "My tracker";
  t.fields[0].label = "Total";
  assert.equal(validationIssue(t), "");
  const stepped = { ...t, fields: [{ ...t.fields[0], target: 0 }] };
  assert.match(validationIssue(stepped), /target/);
  assert.match(validationIssue({ ...t, fields: [newField("field1", "text", "Total")] }, t), /saved fields/);
  assert.equal(nextKey([newField("field2")]), "field3");
  const second = newField("field2", "scale", "Effort");
  assert.match(validationIssue({ ...t, fields: [{ ...second, min: 10, max: 10 }] }), /scale|whole/);
  assert.match(validationIssue({ ...t, fields: [{ ...second, max: 500 }] }), /whole/);
  assert.equal(scoreField({ ...second, direction: "lower" }, 10), 0);
  assert.equal(scoreField(newField("a", "boolean"), true), 100);
  assert.equal(scoreField(newField("b", "text"), "Answer"), null);
  assert.equal(scoreField(newField("c", "duration"), 15), 50);
  assert.equal(scoreField({ ...newField("k", "duration"), weight: 0 }, 50), null);
});
test("curriculum summary stays separate and never substitutes sample fields", () => {
  assert.equal(learningItems(undefined)[0].status, "Loading");
  assert.equal(learningItems(null)[0].status, "Offline");
  assert.equal(learningItems([])[0].href, "/learn");
  const fields = learningItems([{ id: "f", title: "Economics", level: 2, complete: 14, total: 18 }]);
  assert.deepEqual(
    [fields[0].score, fields[0].group, fields[0].status, fields[0].href],
    [78, "Curriculum", "Covered", "/learn?field=f"],
  );
});

import { boardItems, defaults, validOptions } from "../lib/desk.ts";

test("existing layouts stay compatible and never start on an omitted item", () => {
  const oldLayout = {
    order: ["Tracker", "Tracker", "Curriculum", "Invalid"],
    hidden: ["Practice", "Invalid"],
  };
  const old = validOptions(oldLayout);
  assert.deepEqual(old.order, ["Tracker", "Curriculum", "Report", "Practice"]);
  assert.deepEqual(old.omitted, []);
  assert.deepEqual(old.hidden, ["Practice"]);
  const updated = validOptions({ ...old, omitted: ["field-3", "field-3", {}, false], focus: "field-3" });
  assert.deepEqual(updated.omitted, ["field-3"]);
  assert.equal(updated.focus, "");
  assert.deepEqual(validOptions(null), defaults);
});

test("graph and list selection leaves trackers and summary totals unchanged", () => {
  const items = [
    { id: "movement", group: "Tracker", score: 82 },
    { id: "sleep", group: "Tracker", score: 99 },
    { id: "report", group: "Report" },
    { id: "field-3", group: "Curriculum", score: 32 },
    { id: "field-5", group: "Curriculum", score: 11 },
  ];
  const custom = validOptions({ ...defaults, omitted: ["movement", "field-3"] });
  assert.deepEqual(
    boardItems(items, custom).map((t) => t.id),
    ["report", "field-5", "sleep"],
  );
  assert.deepEqual(
    boardItems(items, defaults).map((t) => t.id),
    ["report", "field-3", "field-5", "movement", "sleep"],
  );
  assert.equal(defaults.view, "Overview");
  const saved = validOptions({ view: "Graph", order: ["Report", "Tracker", "Curriculum", "Practice"], hidden: [] });
  assert.equal(saved.view, "Graph");
  assert.equal(validOptions({ ...saved, view: "List" }).view, "List");
  assert.deepEqual(
    boardItems(items, saved).map((t) => t.id),
    ["report", "movement", "sleep", "field-3", "field-5"],
  );
  assert.equal(items[0].score, 82);
  assert.deepEqual(
    boardItems(items, { ...custom, hidden: ["Tracker"] }).map((t) => t.id),
    ["report", "field-5"],
  );
});

test("life score labels and history match the headline without treating missing days as zero", () => {
  assert.deepEqual([0, 1, 50, 100, null, undefined, NaN, "50"].map(lifeScore),
    [300, 306, 575, 850, null, null, null, null]);
  assert.equal(scoreWindow("weekly"), "8-week average");
  assert.equal(scoreWindow("daily"), "14-day average");
  assert.equal(weightLabel(0), "Note only");
  assert.equal(weightLabel(0.002), "<1% weight");
  assert.equal(weightLabel(0.5), "50% weight");
});
