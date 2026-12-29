import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  coldStart, consumeLogin, mobileApp, observeOpeningSound, openingSound,
  setOpeningSound, signedIn,
} from "../lib/app-launch.ts";

test("the installed entry keeps its identity and enters a private session through the app", async () => {
  const manifest = JSON.parse(await readFile(new URL("../public/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.id, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.start_url, "/launch");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.launch_handler.client_mode, "focus-existing");
});

test("an opening cue belongs to one mobile launch or one successful login, with a device mute", (t) => {
  const local = new Map();
  const session = new Map();
  const storage = memory => ({
    getItem: key => memory.get(key) ?? null,
    setItem: (key,value) => memory.set(key,value),
    removeItem: key => memory.delete(key),
  });
  let navigation = "navigate";
  const phone = { standalone: false, maxTouchPoints: 5 };
  const browser = Object.assign(new EventTarget(), { matchMedia: () => ({ matches:false }) });
  const env = {
    document: { referrer: "" },
    performance: { getEntriesByType: () => [{ type:navigation }] },
    window: browser, location: { pathname: "/today", search: "" }, navigator: phone,
    localStorage: storage(local), sessionStorage: storage(session),
  };
  let stop;
  t.after(() => stop?.());
  for (const [key,value] of Object.entries(env)) {
    const old = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{ configurable:true, value });
    t.after(() => old ? Object.defineProperty(globalThis,key,old) : Reflect.deleteProperty(globalThis,key));
  }
  let changes=0;
  stop = observeOpeningSound(() => changes++);
  assert.equal(coldStart(), false);
  assert.equal(consumeLogin(), false);
  signedIn();
  assert.equal(consumeLogin(), true);
  assert.equal(consumeLogin(), false);
  assert.equal(session.size, 0);
  signedIn();
  session.set([...session.keys()][0], String(Date.now()-65_000));
  assert.equal(consumeLogin(), false);
  signedIn();
  env.location.pathname = "/sign-in";
  assert.equal(consumeLogin(), false);

  phone.standalone = true;
  assert.equal(mobileApp(), true);
  signedIn();
  assert.equal(session.size, 0);
  env.location.pathname = "/launch";
  assert.equal(coldStart(), true);
  navigation = "reload";
  assert.equal(coldStart(), false);
  navigation = "back_forward";
  assert.equal(coldStart(), false);
  navigation = "navigate";
  env.location.pathname = "/today";
  env.document.referrer = "https://www.reports.quest/sign-in";
  assert.equal(coldStart(), false);
  env.document.referrer = "";
  assert.equal(coldStart(), true);
  assert.equal(setOpeningSound(false), true);
  assert.equal(openingSound(), false);
  phone.standalone = false;
  signedIn();
  assert.equal(consumeLogin(), false);
  local.clear();
  browser.dispatchEvent(Object.assign(new Event("storage"), {key:null}));
  assert.equal(changes,2);
  assert.equal(openingSound(), true);
  env.localStorage.setItem = () => { throw new Error("storage blocked"); };
  assert.equal(setOpeningSound(false),false);
  assert.equal(openingSound(),false);
  assert.equal(setOpeningSound(true),true);
  env.sessionStorage.setItem = () => { throw new Error("storage blocked"); };
  assert.doesNotThrow(signedIn);
  assert.equal(consumeLogin(),false);
});
