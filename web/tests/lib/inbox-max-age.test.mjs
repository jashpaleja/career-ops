import assert from "node:assert/strict";
import { test } from "node:test";
import {
  INBOX_MAX_AGE_STORAGE_KEY, isTooOld, keepInInbox, parseMaxAgeDays, readInboxKeep, readInboxMaxAge, removeInOrder, writeInboxMaxAge,
} from "../../src/lib/inbox-max-age.mjs";

const OFF = { on: false, days: 7 };
const holding = (value) => ({ getItem: () => value });

test("only postings older than the limit go; undated ones stay", () => {
  const on = { on: true, days: 7 };
  assert.equal(isTooOld(8, on), true);
  assert.equal(isTooOld(7, on), false);
  assert.equal(isTooOld(null, on), false);
  assert.equal(isTooOld(400, OFF), false);
});

test("days must be a whole number from 1 to 365", () => {
  assert.equal(parseMaxAgeDays(" 14 "), 14);
  assert.equal(parseMaxAgeDays(365), 365);
  for (const bad of ["", "0", "-1", "1.5", "1e2", "366", "abc", null, undefined]) assert.equal(parseMaxAgeDays(bad), null, String(bad));
});

test("the setting round-trips, and anything unreadable is off", () => {
  const data = new Map();
  writeInboxMaxAge({ setItem: (k, v) => data.set(k, v) }, { on: true, days: 14 });
  assert.deepEqual(readInboxMaxAge(holding(data.get(INBOX_MAX_AGE_STORAGE_KEY))), { on: true, days: 14 });
  for (const bad of [null, "{", "null", '{"on":true}', '{"on":true,"days":0}', '{"on":"yes","days":7}']) {
    assert.deepEqual(readInboxMaxAge(holding(bad)), OFF, String(bad));
  }
  assert.deepEqual(readInboxMaxAge(null), OFF);
  assert.deepEqual(readInboxMaxAge({ getItem() { throw new Error("denied"); } }), OFF);
  writeInboxMaxAge({ setItem() { throw new Error("quota"); } }, OFF);
});

test("removal stops on the first failure or on cancel, and reports what it removed", async () => {
  const failing = async (url) => { if (url === "b") throw new Error("busy"); };
  assert.deepEqual(await removeInOrder(["a", "b", "c"], failing, () => false), { removed: ["a"], failed: true });
  const seen = [];
  const push = async (url) => { seen.push(url); };
  assert.deepEqual(await removeInOrder(["a", "b", "c"], push, () => seen.length === 2), { removed: ["a", "b"], failed: false });
});

test("links added by hand are remembered once; a damaged list is empty", () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  for (const url of ["a", "b", "a"]) keepInInbox(storage, url);
  assert.deepEqual(readInboxKeep(storage), ["a", "b"]);
  for (const bad of ["{", "{}", "null"]) assert.deepEqual(readInboxKeep(holding(bad)), []);
});
