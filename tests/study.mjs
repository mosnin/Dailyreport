import { test } from "node:test";
import assert from "node:assert/strict";
import { studyCase } from "../components/university/lib/studies.mjs";
import { availablePrerequisite, studyDestinations, studyPlan } from "../components/university/lib/schedule.mjs";
import { template as original, sample } from "../components/university/lib/examples.mjs";
import { subjects, template, readingCopy } from "../components/university/lib/curriculum.mjs";
import { analyze, attemptGroup, attemptLabel, day, replay } from "../components/university/lib/model.mjs";
import { finishStudy, reserveStudy, clearStudyDrafts, readStudy, saveStudy, studyKey } from "../lib/study-draft.ts";

test("assisted practice stays separate from missed independent attempts throughout the workspace", () => {
  const scores = { mechanism: 4, reasoning: 4, application: 4, limits: 4 };
  for (const support of ["Guided", "Prompted"]) {
    assert.equal(attemptGroup({ scores, support }), "Practice");
    assert.equal(attemptLabel({ scores, support }), support + " practice");
    assert.equal(attemptLabel({ scores, support, review: "reject" }), "Excluded");
  }
  const answer = { support: "Independent", scores };
  assert.equal(attemptGroup(answer), "Passed");
  assert.equal(attemptLabel(answer), "Independent pass");
  assert.equal(attemptLabel({ ...answer, review: "reject" }), "Excluded");
  assert.equal(attemptGroup({ ...answer, scores: { ...scores, limits: 2 } }), "Needs work");
});

test("every starter objective has a practice case, a checked reading, and its own task", () => {
  const tasks = new Set();
  const checks = new Set();
  const rubrics = new Set();
  const principles = new Set();
  const sources = new Set();
  for (const subject of subjects) {
    const field = template(subject);
    for (const phase of field.phases)
      for (const system of phase.systems)
        for (const branch of system.subsystems)
          for (const item of branch.objectives) {
            const node = { ...item, type: "objective" };
            const example = studyCase(node, field);
            assert.ok(example, node.title);
            assert.equal(example.phase, phase.title);
            assert.ok(example.task.length < 2400);
            for (const key of ["task", "check", "principle", "variation"])
              assert.ok(example[key].length >= 45);
            for (const [author, title, href] of example.readings) {
              assert.ok(author && title);
              assert.equal(new URL(href).protocol, "https:");
              sources.add(href);
            }
            principles.add(example.principle);
            tasks.add(example.task);
            checks.add(example.check);
            rubrics.add(node.rubric);
            assert.equal(studyCase({ ...node, rubric: "My own rubric." }, field), null);
            assert.equal(studyCase({ ...node, context: "My own material." }, field), null);
            assert.equal(studyCase(node, { title: "My notes" }), null);
            assert.ok(!JSON.stringify(field).includes(example.check));
          }
  }
  assert.equal(tasks.size, 180);
  assert.equal(checks.size, 180);
  assert.equal(rubrics.size, 180);
  assert.equal(principles.size, 60);
  assert.ok(sources.size >= 24);
});

test("the reading layer improves only untouched starter pages and preserves historical records", () => {
  const introductions = new Set();
  const questions = new Set();
  const branches = new Set();
  for (const subject of subjects) {
    const old = original(subject);
    const field = template(subject);
    const before = JSON.stringify(old);
    const after = JSON.stringify(field);
    const walk = (previous, current, type) => {
      const page = { ...previous, type };
      const copy = readingCopy(page, old);
      assert.equal(current.title, previous.title);
      assert.equal(copy.context, current.context);
      assert.equal(copy.rubric, current.rubric);
      assert.equal(readingCopy(page, old, true), page);
      const edited = { ...page, context: "My own editorial notes" };
      assert.equal(readingCopy(edited, old), edited);
      assert.equal(readingCopy(page, { title: "Independent reading" }), page);
      if (type === "objective") {
        assert.equal(previous.context, current.context);
        const study = studyCase(page, old);
        assert.ok(study);
        assert.ok(!after.includes(study.check));
        if (study.extension) assert.ok(study.baseCheck && !after.includes(study.baseCheck));
        return;
      }
      if (type === "phase") introductions.add(current.context.split("\n")[0]);
      if (type === "system") questions.add(current.context);
      if (type === "subsystem") branches.add(current.context);
      const child = { field: "phase", phase: "system", system: "subsystem", subsystem: "objective" }[type];
      const collection = child + "s";
      assert.equal(previous[collection].length, current[collection].length);
      previous[collection].forEach((p, i) => walk(p, current[collection][i], child));
    };
    walk(old, field, "field");
    assert.equal(before, JSON.stringify(old));
    assert.equal(after, JSON.stringify(field));
  }
  assert.equal(introductions.size, 30);
  assert.equal(questions.size, 30);
  assert.equal(branches.size, 60);
});

test("new applications have distinct problems while earlier answers keep their prompts and worked reasoning", () => {
  for (const subject of subjects) {
    const field = template(subject);
    for (const phase of field.phases) {
      for (const branch of phase.systems[0].subsystems) {
        const [explain, apply, extend] = branch.objectives.map((n) => ({ ...n, type: "objective" }));
        const start = studyCase(explain, field);
        const middle = studyCase(apply, field);
        const end = studyCase(extend, field);
        const saved = { answer: "Work in progress" };
        const previous = studyCase(apply, field, saved);
        assert.notEqual(middle.task, previous.task);
        assert.notEqual(middle.check, start.check);
        assert.equal(previous.check, start.check);
        assert.equal(end.baseCheck, start.check);
        assert.equal(studyCase(apply, field, { ...saved, task: previous.task }).task, previous.task);
        assert.equal(studyCase(apply, field, { ...saved, task: middle.task }).task, middle.task);
        assert.equal(studyCase(apply, field, { guided: "yes" }).task, middle.task);
      }
    }
  }
});

test("next study item prefers due retrieval, then unblocked study in the active field", () => {
  const now = day * 200;
  const add = {
    kind: "add",
    data: {
      nodes: [
        { id: "courses", type: "field" },
        { id: "a", parent: "courses", type: "objective" },
        { id: "b", parent: "courses", type: "objective" },
        { id: "c", parent: "courses", type: "objective" },
        { id: "field2", type: "field" },
        { id: "d", parent: "field2", type: "objective" },
        { id: "e", parent: "field2", type: "objective" },
      ],
    },
  };
  const link = { kind: "link", data: { from: "a", to: "b", type: "requires" } };
  function attempt(node, ago, points) {
    const scores = { mechanism: points, reasoning: points, application: points, limits: points };
    return {
      id: node,
      at: now - day * ago,
      kind: "assess",
      data: { node, task: node, evidence: node, support: "Independent", scores },
    };
  }
  const events = [add, link, attempt("b", 3, 2), attempt("c", 9, 3), attempt("d", 1, 4)];
  const graph = analyze(replay(events), now);
  const plan = studyPlan(graph, now);
  assert.deepEqual(
    plan.ready.map((n) => n.id),
    ["c", "b"],
  );
  assert.deepEqual(
    plan.upcoming.map((n) => n.id),
    ["d"],
  );
  assert.deepEqual(
    plan.blocked.map((n) => n.id),
    ["a"],
  );
  assert.deepEqual(
    plan.fresh.map((n) => n.id),
    ["e"],
  );
  assert.equal(plan.next.id, "c");
  assert.equal(studyPlan(graph, now, "field2").next.id, "e");
  const dest = studyDestinations(graph, now);
  assert.deepEqual(dest.get("courses"), {
    objective: "c",
    due: 2,
    reviewAt: now - 2 * day,
    activeAt: now - 3 * day,
  });
  assert.equal(studyPlan(graph, now + 6 * day, "field2").next.id, "d");
  const excluded = analyze(
    replay([...events, { kind: "review", data: { attempt: "b", decision: "reject" } }]),
    now,
  );
  assert.equal(studyPlan(excluded, now).ready.length, 1);
  assert.deepEqual(
    studyPlan(excluded, now).fresh.map((n) => n.id),
    ["e", "b"],
  );
  const passed = analyze(replay([...events, attempt("b", 0, 3)]), now);
  assert.equal(studyPlan(passed, now).blocked.length, 0);
  assert.equal(studyPlan(passed, now + day * 30, "field2").next.id, "d");
  assert.ok(studyPlan(analyze(sample()), now).next);
});

test("tab recovery binds to account, page and revision, expires, clears only study drafts", () => {
  const storage = new Map();
  global.sessionStorage = {
    get length() {
      return storage.size;
    },
    key: (i) => [...storage.keys()][i],
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  try {
    const id = studyKey("a", "p", "answer", "1");
    storage.set("unrelated", "preserve");
    assert.ok(saveStudy(id, { answer: "My reasoning" }));
    assert.deepEqual(readStudy(id), { answer: "My reasoning" });
    assert.equal(readStudy(studyKey("b", "p", "answer", "1")), null);
    assert.equal(readStudy(studyKey("a", "q", "answer", "1")), null);
    assert.equal(readStudy(studyKey("a", "p", "answer", "2")), null);
    assert.equal(saveStudy(studyKey(null, "p", "answer", "2"), { answer: "never" }), false);
    storage.set(id, JSON.stringify({ at: Date.now() - day - 1, fields: { answer: "too old" } }));
    assert.equal(readStudy(id), null);
    saveStudy(id, { answer: "My reasoning" });
    const first = reserveStudy({text: "phase transition"}, "2026-01-01");
    saveStudy(id, first);
    assert.deepEqual(reserveStudy(readStudy(id), "2026-01-02"), first);
    const updated = {...first, text:"latent heat"};
    saveStudy(id, updated);
    finishStudy(id, first);
    assert.deepEqual(readStudy(id),updated);
    finishStudy(id, updated);
    assert.equal(readStudy(id), null);
    saveStudy(id, { answer: "My reasoning" });
    clearStudyDrafts();
    assert.equal(readStudy(id), null);
    assert.equal(storage.get("unrelated"), "preserve");
  } finally {
    delete global.sessionStorage;
  }
});

test("a chapter recommends an available prerequisite through longer chains and cycles", () => {
  const pages = [
    { id: "a", blocked: ["b"] },
    { id: "b", blocked: ["c"] },
    { id: "c", blocked: ["a"] },
    { id: "d", blocked: [] },
    { id: "e", blocked: [] },
  ];
  const graph = { index: new Map(pages.map(p => [p.id, p])) };
  assert.equal(availablePrerequisite(graph, pages[0]), null);
  assert.equal(availablePrerequisite(graph, undefined), null);
  pages[1].blocked.push("d");
  assert.equal(availablePrerequisite(graph, pages[0]), pages[3]);
  pages[0].blocked.push("e");
  assert.equal(availablePrerequisite(graph, pages[0]), pages[4]);
  assert.equal(availablePrerequisite(graph, pages[4]), null);
});
