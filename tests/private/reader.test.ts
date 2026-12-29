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

test("a slow read survives the next poll but never overwrites a concurrent save", async (t) => {
  const reader = new Reader("fixture");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document")!;
  const browser = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: Object.assign(new EventTarget(), { visibilityState: "visible" }),
  });
  t.mock.timers.enable({ apis: ["setInterval"] });
  const requests: Array<(answer: number) => void> = [];
  globalThis.fetch = async (_, init) => {
    assert.ok(init?.signal);
    if (JSON.parse(String(init.body)).kind === "mutation") return Response.json({ value: 1 });
    return new Promise<Response>((resolve) => {
      requests.push((n) => resolve(Response.json({ value: [n] })));
    });
  };
  const disconnect = reader.connect();
  const entry = key("study");
  const leave = reader.subscribe(entry, () => {});
  try {
    await turn();
    t.mock.timers.tick(16_000);
    await turn();
    assert.equal(requests.length, 1);
    requests[0](1);
    await turn();
    assert.equal(reader.items.get(entry)?.data, 1);

    t.mock.timers.tick(8_000);
    await turn();
    assert.equal(requests.length, 2);
    await reader.submit("mutation", { name: "save", args: {} });
    await turn();
    assert.equal(requests.length, 3);
    requests[2](3);
    await turn();
    requests[1](2);
    await turn();
    assert.equal(reader.items.get(entry)?.data, 3);
  } finally {
    leave();
    disconnect();
    t.mock.timers.reset();
    Reflect.deleteProperty(globalThis, "window");
    Object.defineProperty(globalThis, "document", originalDocument);
  }
});

test("navigation cancels only reads, blocks late polls and resumes active subscriptions on return", async (t) => {
  const reader = new Reader("fixture");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document")!;
  const browser = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: Object.assign(new EventTarget(), { visibilityState: "visible" }),
  });
  t.mock.timers.enable({ apis: ["setInterval"] });
  const signals: AbortSignal[] = [];
  let commit!: () => void;
  globalThis.fetch = async (_, init) => {
    const signal = init?.signal;
    assert.ok(signal);
    signals.push(signal);
    if (JSON.parse(String(init.body)).kind === "mutation") {
      return new Promise<Response>(resolve => {
        commit = () => resolve(Response.json({ value: "ok" }));
      });
    }
    if (signals.length > 2) return Response.json({ value: ["latest"] });
    return new Promise<Response>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason));
    });
  };
  const disconnect = reader.connect();
  const entry = key("study");
  const leave = reader.subscribe(entry, () => {});
  try {
    await turn();
    const pending = reader.submit("mutation", { name: "save", args: {} });
    assert.equal(signals.length, 2);
    browser.dispatchEvent(new Event("beforeunload"));
    assert.equal(signals[0].aborted, true);
    assert.equal(signals[1].aborted, false);
    await turn();
    t.mock.timers.tick(8_000);
    await turn();
    browser.dispatchEvent(new Event("pagehide"));
    commit();
    assert.equal(await pending, "ok");
    await turn();
    assert.equal(signals.length, 2);
    assert.equal(reader.warned, false);
    browser.dispatchEvent(new Event("pageshow"));
    await turn();
    assert.equal(signals.length, 3);
    assert.equal(reader.items.get(entry)?.data, "latest");
  } finally {
    leave();
    disconnect();
    t.mock.timers.reset();
    Reflect.deleteProperty(globalThis, "window");
    Object.defineProperty(globalThis, "document", originalDocument);
  }
});
