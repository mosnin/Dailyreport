import { test } from "node:test";
import assert from "node:assert/strict";
import { describeAxisChart } from "../components/charts/chart-description.ts";

const data = [
  { prior: "Dec 25", date: "Jan 1", previous: 0, points: 10 },
  { prior: "Dec 26", date: "Jan 2", previous: 20, points: 5 },
];
const compare = (...keys) => describeAxisChart(
  { kind: "Line chart", data, xDataKey: "date", lines: keys.map(dataKey => ({ dataKey })) },
  {
    names: { previous: "December", points: "January" },
    maxRows: 100,
    formatValue: value => value + " XP",
    cellLabel: (row, key) => key === "previous" ? row.prior : row.date,
  },
);

test("Chart explorer pairs each value and extreme with the day it was earned", () => {
  const both = compare("previous", "points");
  assert.equal(both.describePoint(0), "Dec 25, 0 XP. Jan 1, 10 XP");
  assert.deepEqual(both.rows[1].cellLabels, ["Dec 26", "Jan 2"]);
  assert.deepEqual(both.rows[1].cells, ["20 XP", "5 XP"]);
  assert.match(both.summary, /December.*highest was 20 XP \(Dec 26\)/);
  assert.match(both.summary, /January.*highest was 10 XP \(Jan 1\)/);
  assert.equal(compare("previous").describePoint(1), "Dec 26, 20 XP");
  assert.equal(compare("points").describePoint(1), "Jan 2, 5 XP");
});

test("Ordinary charts keep one row header, including when an observation is missing", () => {
  const single = describeAxisChart(
    { kind: "Line chart", data: [{ label: "Monday" }], xDataKey: "label", lines: [{ dataKey: "minutes" }] },
    { maxRows: 100, formatValue: String },
  );
  assert.equal(single.describePoint(0), "Monday: Minutes No data");
  assert.equal(single.rows[0].header, "Monday");
  assert.equal(single.rows[0].cellLabels, undefined);
});
