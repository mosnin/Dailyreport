import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setImmediate as turn } from "node:timers/promises";
import { Reader } from "../../lib/report-hooks";

const original = globalThis.fetch;
const key = (name: string) => JSON.stringify({ name, args: {} });

before(() => {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { visibilityState: "hidden" },
  });
});

after(() => {
  Reflect.deleteProperty(globalThis, "document");
  globalThis.fetch = original;
});

test("a canceled read or background action does not trigger more reads", async () => {
  const reader = new Reader("fixture");
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    throw new TypeError("Load request cancelled");
  };
  for (const name of ["report", "goals", "trackers"])
    reader.subscribe(key(name), () => {});
  await turn();
  assert.equal(requests, 1);
  await assert.rejects(
    reader.submit("action", { name: "check", args: {} }),
    TypeError,
  );
  await turn();
  assert.equal(requests, 2);
  globalThis.fetch = async () => Response.json({ value: [12, 4, 3] });
  reader.invalidate();
  await turn();
  assert.equal(reader.items.get(key("goals"))?.data, 4);
});

test("a rejected selection cannot block the rest of the batch", async () => {
  const reader = new Reader("fixture");
  const sizes: number[] = [];
  globalThis.fetch = async (_, options) => {
    const { calls } = JSON.parse(String(options?.body)) as {
      calls: { name: string }[];
    };
    sizes.push(calls.length);
    return calls.some((entry) => entry.name === "deleted")
      ? Response.json(null, { status: 400 })
      : Response.json({ value: ["saved"] });
  };
  reader.subscribe(key("deleted"), () => {});
  reader.subscribe(key("remaining"), () => {});
  await turn();
  assert.deepEqual(sizes, [2, 1, 1]);
  assert.equal(reader.items.get(key("remaining"))?.data, "saved");
});

test("a failed write reconciles the affected reports with the server", async () => {
  const reader = new Reader("fixture");
  let revision = 0;
  globalThis.fetch = async (_, options) => {
    if (JSON.parse(String(options?.body)).kind === "mutation")
      return Response.json(null, { status: 409 });
    return Response.json({ value: [++revision] });
  };
  reader.subscribe(key("report"), () => {});
  await turn();
  assert.equal(revision, 1);
  await assert.rejects(
    reader.submit("mutation", { name: "save", args: {} }),
    /Report changed/,
  );
  await turn();
  assert.equal(reader.items.get(key("report"))?.data, 2);
});
