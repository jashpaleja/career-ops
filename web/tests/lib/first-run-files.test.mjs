import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import "../helpers/web-ts-alias-loader.mjs";

const { createFirstRunFiles } = await import("../../src/lib/first-run-files.ts");
const { readNetwork } = await import("../../src/lib/network-store.ts");
const { readOutreach } = await import("../../src/lib/outreach-store.ts");
const { readOutreachSettings } = await import("../../src/lib/outreach-settings.ts");
const { readYourEmail, saveYourEmail } = await import("../../src/lib/your-email.ts");

const readAll = (root) => [readNetwork(root), readOutreach(root, { n: "1" }), readOutreachSettings(root), readYourEmail(root)];

test("a new computer gets every file, and they read the same as no file", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "co-first-run-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const before = readAll(root);
  createFirstRunFiles(root);
  assert.deepEqual(fs.readdirSync(path.join(root, "data")).sort(), ["network.json", "outreach-settings.json", "outreach.json", "your-email.json"]);
  assert.deepEqual(readAll(root), before);
});

test("saved data is kept, and a missing data root is not created", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "co-first-run-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  saveYourEmail(root, "jane@example.com");
  createFirstRunFiles(root);
  createFirstRunFiles(root);
  assert.equal(readYourEmail(root), "jane@example.com");
  createFirstRunFiles(path.join(root, "nope"));
  assert.equal(fs.existsSync(path.join(root, "nope")), false);
});
