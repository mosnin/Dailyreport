import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarClock, reportZone, DAY_MS } from "../lib/progress.ts";
import { telemetry } from "../components/university/lib/model.mjs";

test("the account calendar wins over a travelling device and falls back for older profiles", () => {
  const preferred = "Pacific/Kiritimati";
  const device = "Pacific/Pago_Pago";
  const at = Date.parse("2026-12-31T10:30:00Z");
  assert.equal(calendarClock(reportZone(preferred, device)).day(at), "2027-01-01");
  assert.equal(calendarClock(reportZone(undefined, device)).day(at), "2026-12-30");
  assert.equal(reportZone("Retired/Zone", device), device);
  assert.equal(reportZone({}, "", "invalid", "x".repeat(101)), "UTC");
});

test("rollover finds the next date on a short, long, or skipped local day", () => {
  const ny = calendarClock("America/New_York");
  for (const [start, hours] of [
    ["2026-03-08T05:00:00Z", 23],
    ["2026-11-01T04:00:00Z", 25],
    ["2026-12-31T05:00:00Z", 24],
  ]) {
    const now = Date.parse(start);
    const next = ny.nextDayAt(now);
    assert.equal(next, now + (hours * DAY_MS) / 24);
    assert.equal(ny.day(next - 1), ny.day(now));
    assert.notEqual(ny.day(next), ny.day(now));
    assert.equal(ny.nextDayAt(next - 1), next);
  }
  const samoan = calendarClock("Pacific/Apia");
  const midnight = samoan.nextDayAt(Date.parse("2011-12-30T09:23:00Z"));
  assert.equal(samoan.day(midnight - 1), "2011-12-29");
  assert.equal(samoan.day(midnight), "2011-12-31");
  const nepal = calendarClock("Asia/Kathmandu");
  assert.equal(nepal.nextDayAt(Date.parse("2026-12-31T18:05:00Z")), Date.parse("2026-12-31T18:15:00Z"));
});

test("study charts use the learner's Monday boundary without rewriting evidence or the review interval", () => {
  const a = {
    at: Date.parse("2026-07-13T00:30:00Z"),
    scores: { mechanism: 4, reasoning: 3, application: 3, limits: 3 },
    support: "Independent",
    method: "Retrieval",
  };
  const history = [a, { ...a, at: a.at + DAY_MS, support: "Guided" }, { ...a, review: "reject" }];
  const saved = structuredClone(history);
  const utc = telemetry(history);
  const local = telemetry(history, calendarClock("America/Los_Angeles").day);
  assert.deepEqual(utc.weeks.map((w) => w.week), ["2026-07-13"]);
  assert.deepEqual(local.weeks.map((w) => [w.week, w.passRate]), [["2026-07-06", 100], ["2026-07-13", 0]]);
  assert.equal(local.attempts, 2);
  assert.equal(local.passRate, utc.passRate);
  assert.deepEqual(history, saved);
});
