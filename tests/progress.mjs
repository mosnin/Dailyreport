import { test } from "node:test";
import assert from "node:assert/strict";
import { streak, shiftDay, isDay, dayInZone, summarize, period, readHistory } from "../lib/progress.ts";

const today = "2024-03-11";
const date = (n) => shiftDay(today, n);
const report = (n, override = {}) => ({
  date: date(n),
  report: true,
  trackers: 0,
  practice: false,
  minutes: 0,
  ...override,
});
const ready = { days: [], mastered: 0, demonstrated: 0, fields: [] };
const summary = (records, learning = ready) => summarize({ today, records, learning });

test("calendar arithmetic handles short months, leap years, and local midnight across DST", () => {
  assert.equal(date(-11), "2024-02-29");
  assert.equal(isDay("2023-02-29"), false);
  assert.equal(isDay("2026-04-31"), false);
  assert.equal(isDay("2026-1-10"), false);
  const wakeup = Date.parse("2024-03-11T03:59:59Z");
  assert.equal(dayInZone(wakeup, "America/New_York"), date(-1));
  assert.equal(dayInZone(wakeup + 1000, "America/New_York"), today);
  assert.equal(dayInZone(wakeup, "Asia/Tokyo"), today);
  assert.equal(shiftDay("2025-01-01", -1), "2024-12-31");
});

test("streaks use unique local dates, stay open through today and retain the previous best", () => {
  const dates = [-1, -6, -4, -5, -2, -4, 1].map(date);
  assert.deepEqual(streak([], today), { current: 0, best: 0, active: false });
  assert.deepEqual(streak(dates, today), { current: 2, best: 3, active: false });
  assert.deepEqual(streak([...dates, today], today), { current: 3, best: 3, active: true });
  assert.deepEqual(streak(dates.slice(1), today), { current: 0, best: 3, active: false });
});

test("bad dates, empty placeholders, repeated saves and multiple assessments cannot inflate points", () => {
  const row = report(0, { minutes: 120, practice: true, trackers: 4 });
  const lesson = { date: today, attempts: 9, passes: 3 };
  const result = summary(
    [row, row, report(1), report(-1, { report: false }), report(-2, { date: "not a date" })],
    { ...ready, days: [lesson, lesson, { ...lesson, date: date(1) }] },
  );
  assert.equal(result.days.length, 1);
  assert.equal(result.points, 40);
  assert.equal(result.studyMinutes, 120);
  assert.equal(result.entries, 4);
  assert.equal(result.current.attempts, 9);
  assert.equal(result.unlocked, 2);
  assert.equal(result.badges.find((b) => b.id === "transfer").unlocked, false);
});

test("work from either side contributes to an active streak, separately from report and study streaks", () => {
  const result = summary([report(-2), report(-1, { trackers: 2, report: false })], {
    ...ready,
    days: [{ date: today, attempts: 1, passes: 0 }],
  });
  assert.equal(result.active.current, 3);
  assert.equal(result.reports.current, 0);
  assert.equal(result.studying.current, 1);
  assert.equal(result.tracking.current, 1);
  assert.equal(result.points, 25);
  assert.equal(result.unlocked, 1);
});

test("empty and partial history remain distinct and achievements use real activity", () => {
  const empty = summary([]);
  assert.equal(empty.points, 0);
  assert.equal(empty.level, 1);
  assert.equal(empty.remaining, 100);
  assert.equal(empty.unlocked, 0);
  const partial = summary([report(0)], null);
  assert.equal(partial.reportCount, 1);
  assert.equal(partial.badges.find((b) => b.id === "independent").unavailable, true);
  const records = Array.from({ length: 100 }, (_, i) => report(-i, { minutes: 3, trackers: 1 }));
  const all = summary(records, {
    ...ready,
    days: [{ date: today, attempts: 1, passes: 1 }],
    mastered: 1,
    demonstrated: 1,
  });
  assert.equal(all.points, 2510);
  assert.equal(all.level, 26);
  assert.equal(all.within, 10);
  assert.equal(all.remaining, 90);
  assert.equal(all.unlocked, 9);
  assert.equal(all.badges.length, 9);
  const exact = summary(Array.from({ length: 10 }, (_, i) => report(-i)));
  assert.deepEqual([exact.level, exact.within, exact.remaining], [2, 0, 100]);
});

test("7, 30 and 90 day windows have no overlaps and preserve inactive days", () => {
  for (const n of [7, 30, 90]) {
    const { days } = summary([
      report(0),
      report(1 - n),
      report(-n, { minutes: 6 }),
      report(1 - 2 * n),
      report(-2 * n),
    ]);
    const range = period(days, today, n);
    assert.equal(range.rows.length, n);
    assert.equal(range.rows[0].date, date(1 - n));
    assert.equal(range.rows.at(-1).date, today);
    assert.equal(range.rows.at(-1).previous, 20);
    assert.equal(range.rows[1].points, 0);
    assert.equal(range.change, -10);
    assert.equal(range.active, 2);
    assert.equal(range.current, 20);
    assert.equal(range.previous, 30);
  }
});

test("history rejects non-decreasing cursors instead of looping", async () => {
  await assert.rejects(
    readHistory(today, async (through) => ({ days: [], previous: through })),
    /Invalid progress window/,
  );
});
