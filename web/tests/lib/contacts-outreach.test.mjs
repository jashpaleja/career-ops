import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import { allContacts, companyKey, contactSheet, contactsForJob, filterContacts, sortContacts } from "../../src/lib/contacts.mjs";
import { findMessage, parseOutreachResult } from "../../src/lib/outreach.mjs";
import { xlsx } from "../../src/lib/xlsx.mjs";
import { buildPrompt } from "../../src/lib/run-prompts.mjs";

const person = (name, extra = {}) => ({ name, title: "Recruiter", location: "", linkedin: "", confidence: "high", ...extra });
const jobs = [
  { key: "#1", n: "1", url: "https://a.co/1", href: "/pipeline/1", company: "Foxelli Group", role: "AI Engineer", emailDomain: "foxelli.com", recruiters: [person("Ann Lee"), person("Bo Ray", { email: "bo@foxelli.com" })] },
  { key: "https://a.co/2", n: "", url: "https://a.co/2", href: "/pipeline/saved?url=2", company: "foxelligroup", role: "Data Lead", recruiters: [person("Ann Lee", { title: "Head of Talent" })] },
  { key: "#3", n: "3", url: "https://b.co/3", href: "/pipeline/3", company: "Fubo", role: "Analyst", recruiters: [person("Cy Dee", { location: "Mineola, New York" })] },
];

test("a new job shows the contacts already found at the same company, and only those", () => {
  const { job, contacts, emailDomain } = contactsForJob(jobs, { n: "9", url: "https://a.co/9", company: "Foxelli Group" });
  assert.equal(job, undefined);
  assert.equal(emailDomain, "foxelli.com");
  assert.deepEqual(contacts.map((c) => [c.name, c.from, c.confidence]), [["Ann Lee", "AI Engineer", undefined], ["Bo Ray", "AI Engineer", undefined]]);
  assert.deepEqual(contactsForJob(jobs, { n: "9", url: "", company: "" }).contacts, [], "no company matches nothing");
});

test("a job's own contacts come first and are not repeated", () => {
  const { contacts } = contactsForJob(jobs, { url: "https://a.co/2", company: "foxelligroup" });
  assert.deepEqual(contacts.map((c) => [c.name, c.title, c.from]), [["Ann Lee", "Head of Talent", undefined], ["Bo Ray", "Recruiter", "AI Engineer"]]);
});

test("companyKey ignores spacing, case and accents, and keeps other scripts", () => {
  assert.equal(companyKey("Foxelli Group"), companyKey("foxelligroup"));
  assert.notEqual(companyKey("株式会社"), "");
  assert.equal(companyKey("?"), "");
});

test("the Contacts list has each person once per company, and filters combine", () => {
  const rows = allContacts(jobs);
  assert.deepEqual(rows.map((r) => r.name), ["Ann Lee", "Bo Ray", "Cy Dee"]);
  assert.deepEqual(rows[0].jobs.map((j) => j.role), ["AI Engineer", "Data Lead"]);
  const names = (f) => filterContacts(rows, f).map((r) => r.name);
  assert.deepEqual(names({}), ["Ann Lee", "Bo Ray", "Cy Dee"]);
  assert.deepEqual(names({ position: "data lead" }), ["Ann Lee"]);
  assert.deepEqual(names({ company: "FOX", email: "bo@" }), ["Bo Ray"]);
  assert.deepEqual(names({ location: "new york" }), ["Cy Dee"]);
  assert.deepEqual(names({ domain: "@foxelli.com" }), ["Ann Lee", "Bo Ray"]);
});

test("each column sorts both ways, with empty cells last", () => {
  const rows = allContacts(jobs);
  const names = (column, dir) => sortContacts(rows, column, dir).map((r) => r.name);
  assert.deepEqual(names("name", -1), ["Cy Dee", "Bo Ray", "Ann Lee"]);
  assert.deepEqual(names("location", 1), ["Cy Dee", "Ann Lee", "Bo Ray"]);
  assert.deepEqual(names("location", -1), ["Cy Dee", "Ann Lee", "Bo Ray"]);
  assert.deepEqual(names("email", 1), ["Bo Ray", "Ann Lee", "Cy Dee"], "published, then guessed, then none");
  assert.deepEqual(names("email", -1), ["Bo Ray", "Ann Lee", "Cy Dee"]);
  for (const column of ["position", "company", "domain", "jobs"]) assert.equal(names(column, 1).length, 3);
  assert.equal(rows[0].name, "Ann Lee", "the input is not reordered");
});

test("a message belongs to one person, position and channel", () => {
  const messages = [{ n: "", url: "https://a.co/2", name: "Ann Lee", linkedin: "", channel: "email", text: "hi" }];
  const wanted = { n: "", url: "https://a.co/2", name: "ann lee", linkedin: "", channel: "email" };
  assert.equal(findMessage(messages, wanted)?.text, "hi");
  assert.equal(findMessage(messages, { ...wanted, n: "7" })?.text, "hi", "kept once the saved job is evaluated");
  assert.equal(findMessage(messages, { ...wanted, url: "https://a.co/1" }), undefined, "another position");
  assert.equal(findMessage(messages, { ...wanted, channel: "linkedin" }), undefined);
  assert.equal(findMessage(messages, { ...wanted, name: "Bo Ray" }), undefined);
});

test("parseOutreachResult reads the last JSON object and refuses an incomplete one", () => {
  const out = 'Draft: {"subject": "x"}\n```json\n{"subject": "Hello", "message": "Hi Ann,\\n\\nText"}\n```';
  assert.deepEqual(parseOutreachResult(out, "email"), { subject: "Hello", text: "Hi Ann,\n\nText" });
  assert.deepEqual(parseOutreachResult('{"subject": "", "message": "Hi"}', "linkedin"), { subject: "", text: "Hi" });
  assert.equal(parseOutreachResult('{"subject": "", "message": "Hi"}', "email"), null, "an email needs a subject");
  assert.equal(parseOutreachResult("I could not write it.", "email"), null);
});

test("the outreach prompt names the position and quotes outside text as data", () => {
  const base = { kind: "outreach", input: "Fubo", memory: "", today: "2026-12-28", outreachBrief: { role: "Analyst", channel: "linkedin", contact: { name: 'Cy "Dee"', title: "Recruiter" } } };
  const p = buildPrompt({ ...base, prefetchedJd: "Posting text" });
  assert.match(p, /200 characters or fewer/);
  assert.match(p, /Step 4's framework/, "the default instructions");
  const own = buildPrompt({ ...base, outreachBrief: { ...base.outreachBrief, premium: true, instructions: "Write like a pirate." } });
  assert.match(own, /300 characters or fewer/);
  assert.match(own, /<candidate_instructions>\nWrite like a pirate\.\n</);
  assert.doesNotMatch(own, /Step 4's framework/);
  assert.match(own, /Never invent a fact/);
  assert.ok(p.includes(JSON.stringify({ company: "Fubo", role: "Analyst", person: { name: 'Cy "Dee"', title: "Recruiter" }, posting_text: "Posting text" })));
  assert.match(buildPrompt({ ...base, reportFile: "reports/3.md" }), /read the evaluation report at "reports\/3\.md"/);
});

test("xlsx writes a readable ZIP with escaped text cells", () => {
  const sheet = contactSheet(allContacts(jobs));
  assert.ok(sheet.every((r) => r.length === sheet[0].length));
  const file = xlsx("Contacts", [["Name"], ['=1+1 & <b>\u0001']]);
  const at = file.readUInt32LE(file.length - 6); // where the directory starts
  assert.equal(file.toString("latin1", at, at + 4), "PK\x01\x02");
  const text = file.toString();
  assert.ok(text.includes('t="inlineStr"><is><t xml:space="preserve">=1+1 &amp; &lt;b&gt;</t>'));
  const start = text.lastIndexOf("<?xml", text.indexOf("<worksheet"));
  const body = Buffer.from(text.slice(start, text.indexOf("</worksheet>") + 12));
  assert.ok(file.includes(Buffer.from(new Uint32Array([crc32(body), body.length]).buffer)), "the stored CRC and size match the sheet");
});
