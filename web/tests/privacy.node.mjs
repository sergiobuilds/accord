import assert from "node:assert/strict";
import { test } from "node:test";
import { authOptions } from "../src/lib/authOptions.ts";
import { announceSessionChange, finishOAuthReturn, loginDestination, markOAuthStart, privateScopeChanged, privateStorageKey, sharedWriteAudience, watchSessionChange } from "../src/lib/privacy.ts";

test("drafts are isolated even for shared workspaces and identical item IDs", () => {
  for (const kind of ["mission"]) {
    const key = privateStorageKey(kind, "first", "team", "item");
    assert.equal(key, privateStorageKey(kind, "first", "team", "item"));
    assert.notEqual(key, privateStorageKey(kind, "second", "team", "item"));
    assert.notEqual(key, privateStorageKey(kind, "first", "other", "item"));
    assert.notEqual(privateStorageKey(kind, "a.b", "c"), privateStorageKey(kind, "a", "b.c"));
    assert.notEqual(key, privateStorageKey(kind, "first", "team", "other"));
  }
});

function mockBrowser(t) {
  const storage = () => {
    const data = new Map();
    return { setItem: (k, v) => data.set(k, v), getItem: (k) => data.get(k), removeItem: (k) => data.delete(k) };
  };
  const win = new EventTarget();
  const page = { origin: "https://app.example", pathname: "/", search: "", reloads: 0, reload() { this.reloads++; } };
  for (const [key, value] of Object.entries({
    localStorage: storage(), sessionStorage: storage(), window: win, location: page
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  return { win, page };
}

test("OAuth returns once to the requested route with query string and fragment", (t) => {
  mockBrowser(t);
  const next = "/w/team/day/2030-01-01?x=1#top";
  markOAuthStart(next);
  assert.equal(finishOAuthReturn(), next);
  assert.equal(finishOAuthReturn(), null);
  assert.ok(localStorage.getItem("accord.sessionChange"));
});

test("OAuth retry keeps its destination and does not signal a successful login", (t) => {
  const { page } = mockBrowser(t);
  page.pathname = "/login";
  page.search = "?error=google";
  markOAuthStart("/w/team/settings?section=members");
  const retry = new URL(finishOAuthReturn(), page.origin);
  assert.equal(retry.pathname, "/login");
  assert.equal(retry.searchParams.get("error"), "google");
  assert.equal(retry.searchParams.get("next"), "/w/team/settings?section=members");
  assert.equal(localStorage.getItem("accord.sessionChange"), undefined);
});

test("login only returns to an allowed same-origin route", (t) => {
  mockBrowser(t);
  for (const route of ["/w/team/day/2030-01-01", "/w/team/settings?section=members"]) {
    assert.equal(loginDestination(route), route);
  }
  for (const route of [undefined, "/", "/connections", "/login", "/connect", "/w/team/../../api", "https://elsewhere.example/"]) {
    assert.equal(loginDestination(route), "/");
  }
});

test("protected queries reload on account or workspace change including routes without a workspace", () => {
  assert.equal(privateScopeChanged("a", "a", "one", "one"), false);
  assert.equal(privateScopeChanged("a", "a", "one", undefined), false);
  assert.equal(privateScopeChanged("a", "b", "one", undefined), true);
  assert.equal(privateScopeChanged("a", "a", "one", "two"), true);
});

test("session changes in another tab and restored pages discard old state", (t) => {
  const { win, page } = mockBrowser(t);
  watchSessionChange();
  announceSessionChange();
  const signal = localStorage.getItem("accord.sessionChange");
  assert.ok(signal);
  announceSessionChange();
  assert.notEqual(localStorage.getItem("accord.sessionChange"), signal);
  for (const [type, fields, expected] of [
    ["storage", { key: "unrelated" }, 0], ["storage", { key: "accord.sessionChange" }, 1],
    ["pageshow", { persisted: false }, 1], ["pageshow", { persisted: true }, 2],
  ]) {
    win.dispatchEvent(Object.assign(new Event(type), fields));
    assert.equal(page.reloads, expected);
  }
});

test("writing in a team names that space and its audience; personal and locked spaces show no shared-write prompt", () => {
  const team = { name: "공동 계획", kind: "team", locked: false };
  for (const content of ["플래너·일정·기록을", "미결함 내용을", "일정을", "연락처 메모를"]) {
    const text = sharedWriteAudience(team, content);
    assert.ok(text.includes(team.name) && text.includes("모든 구성원") && text.includes(content));
    assert.equal(sharedWriteAudience({ ...team, kind: "personal" }, content), null);
    assert.equal(sharedWriteAudience({ ...team, locked: true }, content), null);
    assert.equal(sharedWriteAudience(undefined, content), null);
  }
});

test("only explicitly enabled, known login methods are offered", () => {
  const off = { google: false, password: false, register: false, dev: false };
  for (const invalid of [null, [], undefined, "password", { future: true }, { password: "true", register: 1, dev: 1, google: {} }]) {
    assert.deepEqual(authOptions(invalid), off);
  }
  assert.deepEqual(authOptions({ google: true }), { ...off, google: true });
  assert.deepEqual(authOptions({ google: true, password: true }), { ...off, google: true, password: true });
  assert.deepEqual(authOptions({ password: true, register: true }), { ...off, password: true, register: true });
});
