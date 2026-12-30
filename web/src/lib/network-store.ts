import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "@/lib/core/safe-write";
import { contactsForJob } from "@/lib/contacts.mjs";
import { dedupeContacts, sameNetworkJob } from "@/lib/network-recruiters.mjs";
import { readNoteMax } from "@/lib/outreach-settings";
import { readOutreach } from "@/lib/outreach-store";

// data/network.json (user layer): the jobs the user sent to the Network stage
// with the Network button, and the recruiters the network worker found for each.
// Recruiters are third-party personal data: they stay in data/, never in git.

export type Recruiter = {
  name: string;
  title: string;
  location: string;
  linkedin: string;
  /** Older saves have none of the fields below: they were all recruiters. */
  /** Work email, only when a source showed it in full. */
  email?: string;
  category?: "recruiter" | "hiring_manager" | "other";
  /** Likely hiring for this role AND still there. */
  confidence?: "high" | "medium" | "low";
  /** Why that confidence, 10 words or fewer. */
  reason?: string;
  /** Their connection to this role, one sentence. */
  why?: string;
  sources?: string[];
};
export type Posting = { url: string; status: "open" | "closed" | "not_found"; reportsTo: string };
export type NetworkJob = {
  key: string;
  company: string;
  role: string;
  url: string;
  n: string;
  /** Where the job's detail page is: /pipeline/{n} or the saved-job page. */
  href: string;
  addedAt: string;
  /** When the last search finished. Older saves hold only the date. */
  searchedAt?: string;
  /** The part after the @ in the company's email addresses. */
  emailDomain?: string;
  /** Only on saves from before the hiring-managers skill. */
  posting?: Posting;
  recruiters: Recruiter[];
};

const fileOf = (root: string) => path.join(root, "data", "network.json");

export function readNetwork(root: string): NetworkJob[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(fileOf(root), "utf8")) as { jobs?: unknown };
    const jobs = Array.isArray(parsed.jobs) ? (parsed.jobs as NetworkJob[]) : [];
    // Earlier versions saved the same person twice when only one search found their profile link.
    return jobs.map((job) => {
      const recruiters = dedupeContacts(job.recruiters);
      // Searches from before the skill returned a domain may still have found someone's email.
      const emailDomain = job.emailDomain || recruiters.find((r) => r.email)?.email?.split("@")[1];
      return { ...job, emailDomain, recruiters };
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err; // a broken file must not read as an empty Network stage
  }
}

/** What the Contacts card shows for a job, whichever page it was searched from: people, email domain, written messages. */
export function contactsCard(root: string, target: { n: string; url: string; company: string; role: string }) {
  return { ...contactsForJob(readNetwork(root), target), target, written: readOutreach(root, target), noteMax: readNoteMax(root) };
}

function write(root: string, jobs: NetworkJob[]) {
  atomicWrite(fileOf(root), `${JSON.stringify({ jobs }, null, 2)}\n`);
}

/** Add a job to the Network stage (or keep it, if already there). Returns the entry's key. */
// ponytail: read-modify-write with no lock; two clicks in the same millisecond could drop one.
export function addNetworkJob(root: string, job: Omit<NetworkJob, "addedAt" | "recruiters">): string {
  const jobs = readNetwork(root);
  const known = jobs.find((j) => sameNetworkJob(j, job));
  if (known) {
    // Evaluated since it was added: link to its report. The key stays, so a running search still finds the entry.
    if (job.n && !known.n) {
      Object.assign(known, { n: job.n, href: job.href });
      write(root, jobs);
    }
    return known.key;
  }
  write(root, [...jobs, { ...job, addedAt: new Date().toISOString().slice(0, 10), recruiters: [] }]);
  return job.key;
}

/** Store a finished search. A person found again replaces their old entry; other earlier finds are kept. */
export function recordRecruiters(root: string, key: string, found: Recruiter[], emailDomain: string): boolean {
  const jobs = readNetwork(root);
  const job = jobs.find((j) => j.key === key);
  if (!job) return false;
  job.recruiters = dedupeContacts([...found, ...job.recruiters]);
  if (emailDomain) job.emailDomain = emailDomain; // a miss keeps the known one
  delete job.posting; // from an older search; the skill reports no posting status
  job.searchedAt = new Date().toISOString(); // with the time: the Network list is ordered by it
  write(root, jobs);
  return true;
}
