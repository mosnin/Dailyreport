import { test } from "node:test";
import assert from "node:assert/strict";
import { motionOff, motionKey, observeMotion, setStillMotion, stillSetting } from "../lib/motion-preference.ts";

test("motion tracks the OS and other tabs, without losing the local choice", () => {
  assert.equal(motionOff(), false);
  const media = Object.assign(new EventTarget(), { matches: false });
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  };
  const browser = Object.assign(new EventTarget(), { matchMedia: () => media });
  const otherTab = (key) => browser.dispatchEvent(Object.assign(new Event("storage"), { key }));
  let one = 0;
  let two = 0;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  globalThis.window = browser;
  try {
    const leaveOne = observeMotion(() => one++);
    const leaveTwo = observeMotion(() => two++);
    assert.equal(setStillMotion(true), true);
    assert.equal(motionOff(), true);
    assert.equal(memory.get(motionKey), "1");
    assert.equal(stillSetting(), true);
    media.matches = true;
    media.dispatchEvent(new Event("change"));
    setStillMotion(false);
    assert.equal(stillSetting(), false);
    assert.equal(motionOff(), true);
    otherTab("not an interface preference");
    assert.deepEqual([one, two], [3, 3]);
    leaveOne();
    media.matches = false;
    media.dispatchEvent(new Event("change"));
    assert.equal(motionOff(), false);
    storage.setItem(motionKey, "1");
    otherTab(motionKey);
    assert.equal(motionOff(), true);
    memory.clear();
    otherTab(null);
    assert.equal(motionOff(), false);
    assert.deepEqual([one, two], [3, 6]);
    leaveTwo();
    storage.setItem(motionKey, "1");
    otherTab(motionKey);
    assert.deepEqual([one, two], [3, 6]);
    assert.equal(motionOff(), true);

    const unsubscribe = observeMotion(() => two++);
    const remove = storage.removeItem;
    storage.removeItem = () => { throw new Error("storage unavailable"); };
    assert.equal(setStillMotion(false), false);
    assert.equal(motionOff(), false);
    assert.equal(stillSetting(), false);
    assert.equal(two, 7);
    storage.removeItem = remove;
    assert.equal(setStillMotion(false), true);
    assert.equal(memory.has(motionKey), false);
    unsubscribe();
  } finally {
    delete globalThis.window;
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});
