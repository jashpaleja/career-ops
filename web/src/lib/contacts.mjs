// The contacts in data/network.json seen across jobs: which ones a job's page
// shows, and the one list behind the Contacts page and its Excel file.

import { asciiFold } from "./core/ascii-fold.mjs";
import { dedupeContacts, possibleEmails, sameNetworkJob } from "./network-recruiters.mjs";

/** @typedef {import("./network-store").NetworkJob} NetworkJob */
/** @typedef {import("./network-store").Recruiter} Recruiter */

/**
 * "Foxelli Group" on a report and "foxelligroup" from a job board are one company.
 * ponytail: spelling only, so "Acme" and "Acme Inc" stay apart; strip suffixes if that misses contacts.
 * @param {string} [company]
 */
export function companyKey(company) {
  const name = String(company ?? "").trim();
  return asciiFold(name).replace(/ /g, "") || name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * What a job's page shows: the people found for this job first, then the ones
 * already found for other jobs at the same company, marked with that job's role.
 * @param {NetworkJob[]} jobs
 * @param {{ n?: string, url?: string, company?: string }} target
 * @returns {{ job?: NetworkJob, emailDomain: string, contacts: (Recruiter & { from?: string })[] }}
 */
export function contactsForJob(jobs, target) {
  const job = jobs.find((j) => sameNetworkJob(j, target));
  const key = companyKey(target.company || job?.company);
  const others = key ? jobs.filter((j) => j !== job && companyKey(j.company) === key) : [];
  // How likely someone hires for that other role says nothing about this one.
  const borrowed = others.flatMap((o) => o.recruiters.map((r) => ({ ...r, confidence: undefined, reason: undefined, why: undefined, from: o.role || o.company })));
  return {
    job,
    emailDomain: job?.emailDomain || others.find((o) => o.emailDomain)?.emailDomain || "",
    contacts: dedupeContacts([...(job?.recruiters ?? []), ...borrowed]),
  };
}

/**
 * @typedef {{ name: string, title: string, company: string, email: string, possible: string[],
 *   domain: string, linkedin: string, location: string, jobs: { role: string, href: string }[] }} ContactRow
 */

/**
 * Every contact once per company, by company and then name.
 * @param {NetworkJob[]} jobs
 * @returns {ContactRow[]}
 */
export function allContacts(jobs) {
  /** @type {Map<string, NetworkJob[]>} */
  const companies = new Map();
  for (const job of jobs) {
    const key = companyKey(job.company);
    companies.set(key, [...(companies.get(key) ?? []), job]);
  }
  /** @type {ContactRow[]} */
  const rows = [];
  for (const list of companies.values()) {
    const domain = list.find((j) => j.emailDomain)?.emailDomain ?? "";
    for (const r of dedupeContacts(list.flatMap((j) => j.recruiters))) {
      // dedupe keeps everyone apart who is not `r`, so length 1 means the same person.
      const foundIn = list.filter((j) => j.recruiters.some((o) => dedupeContacts([r, o]).length === 1));
      rows.push({
        name: r.name,
        title: r.title,
        company: list[0].company,
        email: r.email ?? "",
        possible: possibleEmails(r.name, domain),
        domain,
        linkedin: r.linkedin,
        location: r.location,
        jobs: foundIn.map((j) => ({ role: j.role, href: j.href })),
      });
    }
  }
  return rows.sort((a, b) => a.company.localeCompare(b.company) || a.name.localeCompare(b.name));
}

/**
 * Rows matching every filled-in filter, ignoring case. Position matches the
 * person's own title or a job they were found for; email also matches guesses.
 * @param {ContactRow[]} rows
 * @param {{ name?: string, position?: string, company?: string, email?: string, domain?: string, location?: string }} filters
 */
export function filterContacts(rows, filters) {
  /** @param {string | undefined} wanted @param {string[]} values */
  const has = (wanted, values) => {
    const w = (wanted ?? "").trim().toLowerCase();
    return !w || values.some((v) => v.toLowerCase().includes(w));
  };
  return rows.filter((r) =>
    has(filters.name, [r.name])
    && has(filters.position, [r.title, ...r.jobs.map((j) => j.role)])
    && has(filters.company, [r.company])
    && has(filters.email, [r.email, ...r.possible])
    && has(filters.domain, [`@${r.domain}`])
    && has(filters.location, [r.location]));
}

/** @typedef {"name" | "position" | "company" | "email" | "domain" | "location" | "jobs"} ContactColumn */

/** @type {Record<ContactColumn, (r: ContactRow) => string>} */
const SORT_TEXT = {
  name: (r) => r.name,
  position: (r) => r.title,
  company: (r) => r.company,
  email: (r) => r.email || r.possible[0] || "",
  domain: (r) => r.domain,
  location: (r) => r.location,
  jobs: (r) => r.jobs.map((j) => j.role || r.company).join("; "),
};

/**
 * Rows by one column, A to Z (dir 1) or Z to A (dir -1). Empty cells go last
 * both ways, and guessed emails after published ones. Ties keep their order.
 * @param {ContactRow[]} rows
 * @param {ContactColumn} column
 * @param {1 | -1} dir
 */
export function sortContacts(rows, column, dir) {
  const text = SORT_TEXT[column];
  const group = (/** @type {ContactRow} */ r) => (!text(r) ? 2 : column === "email" && !r.email ? 1 : 0);
  return [...rows].sort((a, b) => group(a) - group(b) || dir * text(a).localeCompare(text(b), undefined, { numeric: true, sensitivity: "base" }));
}

/**
 * The Excel sheet: a header row, then one row per contact.
 * @param {ContactRow[]} rows
 * @returns {string[][]}
 */
export function contactSheet(rows) {
  return [
    ["Name", "Position", "Company", "Email", "Possible emails (guesses)", "Company domain", "LinkedIn", "Location", "Found for"],
    ...rows.map((r) => [r.name, r.title, r.company, r.email, r.possible.join(", "), r.domain, r.linkedin, r.location, r.jobs.map((j) => j.role).filter(Boolean).join("; ")]),
  ];
}
