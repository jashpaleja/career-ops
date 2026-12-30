// The "network" worker runs the project's hiring-managers skill
// (.claude/skills/hiring-managers/SKILL.md), which ends with one JSON object:
// {email_domain, people: [{person, title, linkedin_url, email, location, why_them, confidence}]}.
// Its content comes from web search results (untrusted), so every field is
// checked and capped here before anything is stored or shown.

import { normalizeUrl } from "./core/url-key.mjs";

const PROFILE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^/?#\s]+\/?$/i;
// Whole addresses only: a masked one ("j***@x.com") or any other text is dropped.
export const EMAIL = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const MAX = 10;
const CONFIDENCE = new Set(["high", "medium", "low"]);
// The skill has no category, so the panel's groups come from the title.
const RECRUITER = /recruit|talent|sourcer|human resources|\bHR\b|people (operations|ops|partner)|(chief|head of|vp,?( of)?|vice president,?( of)?|director,?( of)?) people\b/i;

/** @param {unknown} v @param {number} cap */
const clean = (v, cap) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, cap) : "");

/**
 * @typedef {{ name: string, title: string, location: string, linkedin: string, email: string,
 *   category: "hiring_manager" | "recruiter", confidence: "high" | "medium" | "low",
 *   why: string }} Contact
 */

/**
 * Read the skill's final JSON object. Narration before it is ignored.
 * @param {string} text the worker's assistant text
 * @returns {{ emailDomain: string, contacts: Contact[] } | null} null when no answer could be read
 */
export function parseNetworkResult(text) {
  const s = String(text ?? "");
  const start = [...s.matchAll(/\{\s*"email_domain"\s*:/g)].at(-1)?.index;
  if (start === undefined) return null;
  let raw;
  try { raw = JSON.parse(s.slice(start, s.lastIndexOf("}") + 1)); } catch { return null; }
  if (!Array.isArray(raw.people)) return null;
  const emailDomain = clean(raw.email_domain, 253).replace(/^@/, "").toLowerCase();
  /** @type {Contact[]} */
  const contacts = [];
  for (const c of raw.people) {
    const name = clean(c?.person, 80);
    if (!name) continue;
    let linkedin = clean(c?.linkedin_url, 200).replace(/^http:/i, "https:");
    if (!PROFILE.test(linkedin)) linkedin = "";
    const email = clean(c?.email, 254).replace(/^mailto:/i, "");
    const title = clean(c?.title, 120);
    const confidence = clean(c?.confidence, 10).toLowerCase();
    contacts.push({
      name,
      title,
      location: clean(c?.location, 80),
      linkedin,
      email: EMAIL.test(email) ? email : "",
      category: RECRUITER.test(title) ? "recruiter" : "hiring_manager",
      confidence: /** @type {Contact["confidence"]} */ (CONFIDENCE.has(confidence) ? confidence : "low"),
      why: clean(c?.why_them, 240),
    });
  }
  return { emailDomain: DOMAIN.test(emailDomain) ? emailDomain : "", contacts: dedupeContacts(contacts).slice(0, MAX) };
}

/**
 * One entry per person: same name or same LinkedIn profile. The first entry
 * wins, so pass the newest first. It takes the older profile link, email or location if it has none.
 * @template {{ name: string, linkedin: string, email?: string, location?: string }} T
 * @param {T[]} contacts
 * @returns {T[]}
 */
export function dedupeContacts(contacts) {
  /** @type {T[]} */
  const kept = [];
  /** @param {T} c */
  const nameOf = (c) => c.name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
  /** @param {T} c */
  const profileOf = (c) => c.linkedin.toLowerCase().match(/\/in\/([^/?#]+)/)?.[1];
  for (const c of contacts) {
    const i = kept.findIndex((k) => nameOf(k) === nameOf(c) || (profileOf(c) !== undefined && profileOf(k) === profileOf(c)));
    if (i < 0) kept.push(c);
    else {
      if (!kept[i].linkedin && c.linkedin) kept[i] = { ...kept[i], linkedin: c.linkedin };
      if (!kept[i].email && c.email) kept[i] = { ...kept[i], email: c.email };
      if (!kept[i].location && c.location) kept[i] = { ...kept[i], location: c.location };
    }
  }
  return kept;
}

const NOT_A_NAME = /^(dr|mr|mrs|ms|prof|jr|sr|ii|iii|iv|phd|mba|cpa|pmp|md|esq)$/;
/** @type {Record<string, string>} letters that do not split into a base letter and an accent */
const LETTERS = { ß: "ss", ø: "o", ł: "l", æ: "ae", œ: "oe", đ: "d", ð: "d", þ: "th", ı: "i" };

/**
 * Every likely work address for a person, most common pattern first. These are
 * guesses: they are only copied, never stored or shown as a found email.
 * ponytail: last name = last word, so "van der Berg" gives "berg"; add particles if that misses people.
 * @param {string} name @param {string} domain
 * @returns {string[]} only first@ when there is no full last name, [] when nothing is usable
 */
export function possibleEmails(name, domain) {
  const words = name
    .replace(/\(.*?\)|".*?"|,.*$/g, " ") // nicknames, and credentials after a comma
    .toLowerCase().normalize("NFD").replace(/[ßøłæœđðþı]/g, (c) => LETTERS[c])
    .split(/\s+/).map((w) => w.replace(/[^\p{L}]/gu, "")).filter((w) => w && !NOT_A_NAME.test(w));
  // Another script (e.g. Chinese) has no address to build from.
  if (!domain || !words.length || words.some((w) => /[^a-z]/.test(w))) return [];
  const f = words[0];
  const l = words.length > 1 ? words[words.length - 1] : "";
  const users = l.length > 1
    ? [`${f}.${l}`, f, f[0] + l, f + l, `${f}_${l}`, `${f[0]}.${l}`, f + l[0], l + f, `${l}.${f}`, l]
    : [f];
  return [...new Set(users)].map((u) => `${u}@${domain}`);
}

/**
 * Link that opens a new Gmail message with these fields filled in. Nothing is sent.
 * authuser picks which signed-in Google account writes it; without it Gmail uses the default one.
 * @param {{ to?: string, subject?: string, body?: string, cc?: string, bcc?: string, authuser?: string }} message
 */
export function gmailLink({ to = "", subject = "", body = "", cc = "", bcc = "", authuser = "" }) {
  const params = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  if (cc) params.set("cc", cc);
  if (bcc) params.set("bcc", bcc);
  if (authuser) params.set("authuser", authuser);
  return `https://mail.google.com/mail/?${params}`;
}

/**
 * Key for one job in data/network.json: tracker rows by number, saved jobs by posting URL.
 * @param {{ n?: string, url?: string }} job
 */
export function networkKey({ n, url }) {
  return n ? `#${n}` : String(url ?? "");
}

/**
 * Whether two entries are the same job. A saved job has only its URL until it is
 * evaluated and gets a tracker number, so the URL decides unless both have one.
 * @param {{ n?: string, url?: string }} a @param {{ n?: string, url?: string }} b
 */
export function sameNetworkJob(a, b) {
  if (a.n && b.n) return a.n === b.n;
  const url = normalizeUrl(a.url);
  return Boolean(url) && url === normalizeUrl(b.url);
}

/**
 * Jobs by when their last search finished, newest first; never searched go last.
 * Ties put the job added later first. ISO text compares as time, and an older
 * save's plain date sorts before any time on that day.
 * @template {{ searchedAt?: string }} T
 * @param {T[]} jobs in the order they were added
 * @returns {T[]}
 */
export function newestSearchFirst(jobs) {
  const at = (/** @type {T} */ job) => job.searchedAt ?? "";
  return [...jobs].reverse().sort((a, b) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0));
}
