"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { Check, MapPin, Search } from "lucide-react";
import { CompanyLogo } from "@/components/company-logo";
import { GmailIcon, LinkedInIcon, WrittenIcon } from "@/components/channel-icons";
import { CopyText, useCopy } from "@/components/copy-text";
import { OutreachDialog, type OutreachTarget } from "@/components/pipeline/outreach-dialog";
import type { NetworkJob, Posting, Recruiter } from "@/lib/network-store";
import { findMessage, type Channel, type OutreachMessage } from "@/lib/outreach.mjs";
import { gmailLink, newestSearchFirst, possibleEmails } from "@/lib/network-recruiters.mjs";
import { useT } from "@/components/i18n-provider";

/** The Network stage: only jobs sent here with the Network button, with how many people were found. The job page lists them. */
export function NetworkPanel({ jobs }: { jobs: NetworkJob[] }) {
  const t = useT();
  if (jobs.length === 0) {
    return <p className="mt-6 text-center text-sm text-muted">{t("No jobs in Network yet. Open a job and press Network to find people to contact at that company.")}</p>;
  }
  return (
    <ul className="mt-4 space-y-3">
      {newestSearchFirst(jobs).map((job) => (
        <li key={job.key} className="rounded-2xl border border-border">
          <Link href={job.href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface/40">
            <CompanyLogo name={job.company} size={24} />
            <div className="min-w-0">
              <p className="font-medium text-foreground">{job.company}</p>
              <p className="truncate text-xs text-muted">{job.role}</p>
            </div>
            <span className="ml-auto shrink-0 text-xs text-faint tabular-nums">
              {job.searchedAt
                ? t.n(job.recruiters.length, "{n} contact", "{n} contacts")
                : t("No search finished yet")}
            </span>
          </Link>
          <PostingLine posting={job.posting} className="px-4 pb-2" />
        </li>
      ))}
    </ul>
  );
}

/** from: the other position at this company they were found for. */
type Contact = Recruiter & { from?: string };
type Open = (person: Contact, channel: Channel) => void;

const CONFIDENCE_LABEL = { high: "High", medium: "Medium", low: "Low" } as const;
const CONFIDENCE_TONE = {
  high: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-400",
  medium: "bg-amber-500/10 text-amber-800 dark:text-amber-400",
  low: "bg-surface text-faint",
} as const;
const RANK = { high: 0, medium: 1, low: 2 } as const;

/** Saves from an earlier version hold a 0–1 number; newer ones hold the label. */
function level(r: Recruiter): Recruiter["confidence"] {
  const c = r.confidence as unknown;
  if (typeof c === "number") return c >= 0.7 ? "high" : c >= 0.4 ? "medium" : "low";
  return c === "high" || c === "medium" || c === "low" ? c : undefined;
}

/** What the last search learned about the posting: open or not, and who the role reports to. */
function PostingLine({ posting, className = "" }: { posting?: Posting; className?: string }) {
  const t = useT();
  if (!posting || (posting.status === "not_found" && !posting.reportsTo)) return null;
  const status = { open: t("Posting open"), closed: t("Posting closed"), not_found: t("Posting not found") }[posting.status];
  return (
    <p className={`text-xs text-muted ${className}`}>
      {posting.url ? <a href={posting.url} target="_blank" rel="noopener noreferrer" className="hover:text-brand-text hover:underline">{status}</a> : status}
      {posting.reportsTo && <> · {t("Reports to {title}", { title: posting.reportsTo })}</>}
    </p>
  );
}

/** Their LinkedIn profile, or a Google search for it when the search found no profile link. */
export function profileHref(r: { name: string; linkedin: string }, company: string): string {
  return r.linkedin || `https://www.google.com/search?${new URLSearchParams({ q: `site:linkedin.com/in "${r.name}" ${company}` })}`;
}

/** Gmail icon that opens a new message to this person and copies the address. In black and white: every likely address, in BCC. */
export function GmailButton({ email, authuser, label, guessed = false }: { email: string; authuser: string; label: string; guessed?: boolean }) {
  const t = useT();
  const { state, copy } = useCopy();
  return (
    // Above the row's stretched button, so a click here does not open the messages.
    <span className="relative z-10 inline-flex items-center gap-1.5">
      <a
        href={gmailLink({ [guessed ? "bcc" : "to"]: email, authuser })}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => copy(email)}
        title={label}
        aria-label={label}
        className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      >
        {state === "copied" ? <Check className="size-4 text-emerald-800 dark:text-emerald-400" /> : <GmailIcon mono={guessed} className="h-3 w-4 text-foreground" />}
      </a>
      <span role="status" className="break-all text-xs text-muted">
        {state === "copied" ? t("Copied") : state === "failed" ? email : ""}
      </span>
    </span>
  );
}

/** LinkedIn icon to their profile, or a magnifying glass that searches for it. */
export function ProfileLink({ person, company }: { person: { name: string; linkedin: string }; company: string }) {
  const t = useT();
  const label = person.linkedin ? t("Open {name} on LinkedIn", { name: person.name }) : t("Search LinkedIn for {name} at {company}", { name: person.name, company });
  return (
    <a
      href={profileHref(person, company)}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
      className="relative z-10 inline-flex size-7 items-center justify-center rounded-md text-brand-text transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
    >
      {person.linkedin ? <LinkedInIcon /> : <Search className="size-3.5" />}
    </a>
  );
}

function RecruiterList({ recruiters, company, domain, authuser, written, target, onOpen, className = "" }: { recruiters: Contact[]; company: string; domain: string; authuser: string; written: OutreachMessage[]; target: OutreachTarget; onOpen: Open; className?: string }) {
  const t = useT();
  return (
    <ul className={`divide-y divide-border ${className}`}>
      {recruiters.map((r) => {
        const conf = level(r);
        const guesses = possibleEmails(r.name, domain);
        return (
        <li key={r.linkedin || r.name} className="px-4 py-1.5 text-sm">
          {/* The whole row opens the messages for this person. The icons above it do their own thing. */}
          <div className="relative -mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover">
            <span className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onOpen(r, "email")}
                title={t("Write to {name}", { name: r.name })}
                className="cursor-pointer text-left font-medium text-brand-text after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-brand"
              >
                {r.name}
              </button>
              <ProfileLink person={r} company={company} />
              {r.email && <GmailButton email={r.email} authuser={authuser} label={t("Write to {email} in Gmail and copy the address", { email: r.email })} />}
              {guesses.length > 0 && (
                <GmailButton guessed email={guesses.join(", ")} authuser={authuser} label={t.n(guesses.length, "Write to {n} possible email for {name} in Gmail, in BCC, and copy it (guess)", "Write to {n} possible emails for {name} in Gmail, in BCC, and copy them (guesses)", { name: r.name })} />
              )}
              {(["email", "linkedin"] as const).filter((channel) => findMessage(written, { ...target, name: r.name, linkedin: r.linkedin, channel })).map((channel) => {
                const label = channel === "email" ? t("Email written for this position. Open it.") : t("LinkedIn message written for this position. Open it.");
                return (
                  <button key={channel} type="button" onClick={() => onOpen(r, channel)} title={label} aria-label={label} className="relative z-10 inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                    <WrittenIcon channel={channel} />
                  </button>
                );
              })}
            </span>
            {r.title && <span className="min-w-0 truncate text-muted">{r.title}</span>}
            {r.location && (
              <span className="ml-auto inline-flex items-center gap-1 text-xs text-faint">
                <MapPin className="size-3" /> {r.location}
              </span>
            )}
            {r.from && <span className="text-xs text-faint">{t("Found for {role}", { role: r.from })}</span>}
            {conf && (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CONFIDENCE_TONE[conf]}`} title={r.reason}>
                {CONFIDENCE_LABEL[conf]}{r.reason && ` · ${r.reason}`}
              </span>
            )}
          </div>
          {(r.why || r.sources?.length) && (
            <p className="pb-1 text-xs text-muted">
              {r.why}
              {r.sources?.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="ml-2 text-faint hover:text-brand-text hover:underline">
                  [{i + 1}]
                </a>
              ))}
            </p>
          )}
        </li>
        );
      })}
    </ul>
  );
}

/** Contacts under small headings: hiring managers, recruiters, others. Most confident first. */
function ContactGroups({ recruiters, company, domain, authuser, written, target, onOpen, className = "" }: { recruiters: Contact[]; company: string; domain: string; authuser: string; written: OutreachMessage[]; target: OutreachTarget; onOpen: Open; className?: string }) {
  const t = useT();
  // Stable sort: within a level, the search's own order (best contact first) stays.
  const byConfidence = (a: Contact, b: Contact) => RANK[level(a) ?? "low"] - RANK[level(b) ?? "low"];
  const groups: [string, Contact[]][] = [
    [t("Likely hiring managers"), recruiters.filter((r) => r.category === "hiring_manager")],
    // Older saves have no category: they were all recruiters.
    [t("Recruiters"), recruiters.filter((r) => !r.category || r.category === "recruiter")],
    [t("Others worth contacting"), recruiters.filter((r) => r.category === "other")],
  ];
  return (
    <div className={className}>
      {groups.filter(([, list]) => list.length).map(([label, list]) => (
        <div key={label}>
          <p className="px-5 pt-3 text-xs font-medium uppercase tracking-wide text-faint">{label}</p>
          <RecruiterList recruiters={[...list].sort(byConfidence)} company={company} domain={domain} authuser={authuser} written={written} target={target} onOpen={onOpen} className="[&>li]:px-5" />
        </div>
      ))}
    </div>
  );
}

/**
 * Contacts for one job, for its detail page: found for it, or already found for
 * another position at the same company. Styled like the Verdict callout.
 * yourEmail: the Google account Gmail opens. written: the messages for this position. noteMax: LinkedIn's limit for this user.
 */
export function RecruitersCard({ job, contacts, emailDomain, target, written, noteMax, yourEmail, tone = "border-border bg-surface/50", className = "" }: { job?: NetworkJob; contacts: Contact[]; emailDomain: string; target: OutreachTarget; written: OutreachMessage[]; noteMax: number; yourEmail: string | null; tone?: string; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState<{ person: Contact; channel: Channel } | null>(null);
  return (
    <section className={`rounded-2xl border py-5 ${tone} ${className}`}>
      {emailDomain && (
        <p className="mb-4 flex flex-wrap items-baseline gap-x-3 px-5">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-faint">{t("Email domain")}</span>
          <CopyText text={`@${emailDomain}`} className="text-sm font-medium text-foreground" />
        </p>
      )}
      <p className="px-5 font-mono text-[11px] uppercase tracking-[0.16em] text-faint">{t("Contacts")}</p>
      <PostingLine posting={job?.posting} className="mt-1 px-5" />
      {contacts.length > 0 ? (
        <ContactGroups recruiters={contacts} company={target.company} domain={emailDomain} authuser={yourEmail ?? ""} written={written} target={target} onOpen={(person, channel) => setOpen({ person, channel })} className="mt-1" />
      ) : (
        <p className="mt-2 px-5 text-sm text-muted">
          {!job ? t("None yet. Press Network to find the likely hiring manager, recruiters and others to contact at this company.") : job.searchedAt ? t("The last search found nobody to contact.") : t("Search running or not finished yet.")}
        </p>
      )}
      {open && (
        <Suspense>
          <OutreachDialog person={open.person} target={target} messages={written} noteMax={noteMax} initialChannel={open.channel} onClose={() => setOpen(null)} />
        </Suspense>
      )}
    </section>
  );
}
