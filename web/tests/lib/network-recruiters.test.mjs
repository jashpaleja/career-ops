import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { dedupeContacts, gmailLink, networkKey, newestSearchFirst, parseNetworkResult, possibleEmails, sameNetworkJob } from "../../src/lib/network-recruiters.mjs";
import { argValue, claudeCliArgs, toolNames } from "../../src/lib/claude-invocation.mjs";
import { buildPrompt } from "../../src/lib/run-prompts.mjs";

test("parseNetworkResult reads the skill's final JSON object and checks every field", () => {
  const out = parseNetworkResult(`Searching [1] for Acme…\n${JSON.stringify({ email_domain: "@Acme.test", people: [
    { person: "Jane Doe", title: "VP, Business Analytics", linkedin_url: "https://www.linkedin.com/in/example-jane-doe", email: "jdoe@acme.test", location: "New York, New York", why_them: "Runs the team [analytics].", confidence: "High" },
    { person: "Jane Doe", linkedin_url: "https://www.linkedin.com/in/example-jane-doe" }, // duplicate
    { person: "Rob Roe", title: "Talent Acquisition", linkedin_url: "javascript:alert(1)", email: "r***@acme.test", confidence: "certain" },
    { title: "no name" },
  ] })}`);
  assert.deepEqual(out, { emailDomain: "acme.test", contacts: [
    { name: "Jane Doe", title: "VP, Business Analytics", location: "New York, New York", linkedin: "https://www.linkedin.com/in/example-jane-doe", email: "jdoe@acme.test", category: "hiring_manager", confidence: "high", why: "Runs the team [analytics]." },
    { name: "Rob Roe", title: "Talent Acquisition", location: "", linkedin: "", email: "", category: "recruiter", confidence: "low", why: "" },
  ] });
});

test("parseNetworkResult returns null without a readable answer, and no contacts when nobody fits", () => {
  assert.equal(parseNetworkResult("I could not find anyone."), null);
  assert.equal(parseNetworkResult('{"email_domain": "a.test", broken'), null);
  assert.deepEqual(parseNetworkResult('No one found.\n{"email_domain":"not a domain","people":[]}'), { emailDomain: "", contacts: [] });
});

test("dedupeContacts keeps the newest entry per person and its known profile link, email and location", () => {
  const link = "https://www.linkedin.com/in/example-max-cole/";
  assert.deepEqual(dedupeContacts([
    { name: "Max Cole", linkedin: "", title: "new" },
    { name: "Ann Lee", linkedin: "https://www.linkedin.com/in/example-ann-lee", title: "new" },
    { name: "max  cole", linkedin: link, email: "max@x.test", location: "Austin", title: "old" }, // same name, only the old one has a link and email
    { name: "Ann B. Lee", linkedin: "https://linkedin.com/in/Example-Ann-Lee/", title: "old" }, // same profile
    { name: "Bo Ray", linkedin: "", title: "old" },
  ]), [
    { name: "Max Cole", linkedin: link, title: "new", email: "max@x.test", location: "Austin" },
    { name: "Ann Lee", linkedin: "https://www.linkedin.com/in/example-ann-lee", title: "new" },
    { name: "Bo Ray", linkedin: "", title: "old" },
  ]);
});

test("the network prompt is the project's hiring-managers skill with the job filled in", () => {
  const skill = fs.readFileSync(new URL("../../../.claude/skills/hiring-managers/SKILL.md", import.meta.url), "utf8");
  const prompt = buildPrompt({ kind: "network", input: "Acme", memory: "", today: "2026-12-27", networkBrief: { role: "Senior Business Analyst", url: "https://x.test/1", skill } });
  assert.match(prompt, /^Request \(company, then position\): Acme, Senior Business Analyst \(posting the user saved: https:\/\/x\.test\/1\)/);
  assert.doesNotMatch(prompt, /\$ARGUMENTS|allowed-tools/);
  assert.match(prompt, /"email_domain":"","people":\[\{"person":"","title":"","linkedin_url":"","email":"","location":""/);
});

test("the network worker cannot swap in a same-named user-level skill", () => {
  assert.ok(toolNames(argValue(claudeCliArgs({ kind: "network", prompt: "x" }), "--disallowedTools")).includes("Skill"));
});

test("possibleEmails lists the ten patterns, most common first", () => {
  assert.equal(possibleEmails("Jane doe", "acme.test").join(", "),
    "jane.doe@acme.test, jane@acme.test, jdoe@acme.test, janedoe@acme.test, jane_doe@acme.test, j.doe@acme.test, janed@acme.test, doejane@acme.test, doe.jane@acme.test, doe@acme.test");
  const first = (/** @type {string} */ name) => possibleEmails(name, "x.test")[0];
  assert.equal(first('Dr. José "Pepe" M. Núñez-O\'Neil Jr., MBA'), "jose.nunezoneil@x.test");
  assert.equal(first("Søren (Sam) Łuk"), "soren.luk@x.test");
  assert.deepEqual(possibleEmails("Jane D.", "x.test"), ["jane@x.test"]);
  assert.deepEqual(possibleEmails("王伟", "x.test"), []);
  assert.deepEqual(possibleEmails("Jane Doe", ""), []);
});

test("gmailLink fills in the message, and leaves cc, bcc and authuser out when empty", () => {
  const all = new URL(gmailLink({ to: "a@x.com", subject: "Hi & bye", body: "Hello", cc: "b@x.com,d@x.com", bcc: "me+1@x.com" }));
  assert.equal(all.origin + all.pathname, "https://mail.google.com/mail/");
  assert.deepEqual(Object.fromEntries(all.searchParams), { view: "cm", fs: "1", to: "a@x.com", su: "Hi & bye", body: "Hello", cc: "b@x.com,d@x.com", bcc: "me+1@x.com" });
  assert.equal(new URL(gmailLink({ to: "a@x.com", authuser: "you@gmail.com" })).searchParams.get("authuser"), "you@gmail.com");
  assert.equal(gmailLink({ to: "a@x.com" }), "https://mail.google.com/mail/?view=cm&fs=1&to=a%40x.com&su=&body=");
});

test("sameNetworkJob matches a saved job with its later tracker row", () => {
  const url = "https://jobs.x.test/1";
  assert.ok(sameNetworkJob({ n: "", url }, { n: "12", url: `${url}/?utm_source=a` }));
  assert.ok(sameNetworkJob({ n: "12", url }, { n: "12", url: "" }));
  assert.ok(!sameNetworkJob({ n: "12", url }, { n: "13", url }));
  assert.ok(!sameNetworkJob({ n: "12", url: "" }, { n: "", url: "" }));
});

test("networkKey prefers the tracker number", () => {
  assert.equal(networkKey({ n: "12", url: "https://x" }), "#12");
  assert.equal(networkKey({ n: "", url: "https://x" }), "https://x");
});

test("the Network list puts the latest finished search first", () => {
  const jobs = [
    { key: "never" },
    { key: "date-a", searchedAt: "2026-12-28" },
    { key: "noon", searchedAt: "2026-12-28T12:00:00.000Z" },
    { key: "old", searchedAt: "2026-12-20" },
    { key: "date-b", searchedAt: "2026-12-28" },
    { key: "nine", searchedAt: "2026-12-28T09:00:00.000Z" },
  ];
  assert.deepEqual(newestSearchFirst(jobs).map((j) => j.key), ["noon", "nine", "date-b", "date-a", "old", "never"]);
  assert.equal(jobs[0].key, "never", "the input is not reordered");
});
