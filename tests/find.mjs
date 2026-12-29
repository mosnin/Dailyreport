import { test } from "node:test";
import assert from "node:assert/strict";
import { collectText, excerpt, finder, findRecords, combineMatches } from "../lib/find.ts";

test("finder retrieves accented words, dates and multi-word evidence with short extracts", () => {
  const f = finder("cafe 2024");
  f.consider("daily", "Daily report", "/a", "A different café", "2023-12-31");
  f.consider(
    "daily",
    "Daily report",
    "/b",
    "Before ".repeat(80) + "CAFÉ " + "after ".repeat(80),
    "2024-09-01",
  );
  assert.equal(f.hits.length, 1);
  assert.equal(f.hits[0].href, "/b");
  assert.match(f.hits[0].preview, /^….*CAFÉ.*…$/);
  assert.ok(f.hits[0].preview.length <= 182);
  assert.equal(
    collectText([
      {
        id: "one",
        title: "Café",
        notes: ["Medium", { answer: "yes", personId: "2" }],
        email: "address",
        metadata: { name: "private" },
        embedding: [1, 2],
        url: "secret",
        token: "secret",
      },
    ]),
    "Café · Medium · yes",
  );
  assert.equal(excerpt("## **Title**\n[Open](https://example.com)"), "Title Open");
  assert.throws(() => finder("   "));
  assert.throws(() => finder("a".repeat(161)));
});

test("exact match wins, high volume sources do not crowd out other types", () => {
  const results = finder("threshold");
  for (let i = 0; i < 91; i++) results.consider("page", "Threshold " + i, "/" + i, "curriculum");
  results.consider("note", "Threshold", "/note", "inference");
  results.consider("daily", "Daily report", "/d", "Reached a threshold.");
  const all = combineMatches(results.hits, null);
  assert.equal(all.learning, false);
  assert.equal(all.records, true);
  assert.equal(all.total, 93);
  assert.equal(all.hits.length, 62);
  assert.equal(all.hits[0].kind, "note");
  assert.equal(all.hits.at(-1).kind, "daily");
});

test("history follows sparse records with strictly older date ranges", async () => {
  const calls = [];
  const result = await findRecords("2026-12-31", async (day, first) => {
    calls.push([day, first]);
    return { hits: [day], previous: first ? "2015-06-12" : null };
  });
  assert.deepEqual(calls, [
    ["2026-12-31", true],
    ["2015-06-12", false],
  ]);
  assert.deepEqual(result, ["2026-12-31", "2015-06-12"]);
  await assert.rejects(findRecords("2026-01-01", async (day) => ({ hits: [], previous: day })));
});

import { readAnswer } from "../lib/insight-answer.ts";
test("a malformed AI chart does not erase the accompanying answer", () => {
  const chart = {
    type: "bar",
    title: "Days",
    xKey: "day",
    dataKeys: ["count"],
    data: [{ day: "Mon", count: 1 }],
  };
  const parse = (plot) => readAnswer(JSON.stringify({ message: "Saved", chart: plot }));
  assert.deepEqual(parse(chart), { message: "Saved", chart });
  assert.deepEqual(parse({ ...chart, dataKeys: "count" }), { message: "Saved", chart: null });
  assert.deepEqual(parse({ ...chart, data: [{ inner: { property: true } }] }), {
    message: "Saved",
    chart: null,
  });
  assert.throws(() => readAnswer('{"message": {}}'));
});

import {problemSuggestions} from "../lib/insight-answer.ts";
test("AI suggestions belong to existing problems and never set a manual decision",()=>{
  const row={problemTitle:"Storage",aiResolved:true,aiEvidence:"Gauge verified."};
  const raw=JSON.stringify({results:[{...row,solvedManually:true},row,{...row,problemTitle:"Invented"}]});
  assert.deepEqual(problemSuggestions(raw,["storage"]),[row]);
  assert.throws(()=>problemSuggestions(JSON.stringify({results:[{...row,aiResolved:"yes"}]}),["Storage"]));
});
