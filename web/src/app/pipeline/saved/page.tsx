import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { CompanyLogo } from "@/components/company-logo";
import { careerOpsRoot, readInbox, readScanDates } from "@/lib/career-ops";
import { contactsCard } from "@/lib/network-store";
import { readYourEmail } from "@/lib/your-email";
import { RecruitersCard } from "@/components/pipeline/network-panel";
import { postingHref, postingLabel } from "@/lib/posting-url.mjs";
import { sourceFromUrl } from "@/lib/inbox";
import { getT } from "@/lib/i18n/server";
import { prefetchJd } from "@/lib/jd-prefetch.mjs";
import { runCoreCli } from "@/lib/core-cli";
import { EvaluateSavedButton } from "@/components/pipeline/evaluate-saved-button";
import { NetworkButton } from "@/components/pipeline/network-button";

export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

// Detail for a job saved from the inbox. It has no report yet, so this shows
// whatever the scan recorded in data/pipeline.md and scan-history.tsv.
export default async function SavedJobPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const url = one(params.url);
  const t = await getT();
  const job = readInbox().find((j) => j.url === url);
  const company = job?.company || one(params.company) || t("Unknown company");
  const role = job?.role || one(params.role);
  const href = postingHref(url);
  const facts: [string, string | undefined][] = [
    [t("Location"), job?.location],
    [t("Compensation"), job?.compensation],
    [t("Posted"), job?.postedAt],
    [t("First seen"), readScanDates().get(url)],
    [t("Source"), sourceFromUrl(url) ?? undefined],
    [t("Inbox"), job ? (job.done ? t("Processed") : t("Pending")) : t("No longer in the inbox")],
  ];
  return (
    <PageFrame width="wide">
      <Link href="/pipeline?tab=ALL" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-brand-text">
        <ArrowLeft className="size-4" /> {t("Pipeline")}
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <CompanyLogo name={company} size={36} />
        <div className="min-w-0">
          <h1 className="font-display text-2xl tracking-tight text-landing">{role || company}</h1>
          {role && <p className="text-sm text-muted">{company}</p>}
        </div>
        {href && (
          <div className="ml-auto flex flex-wrap items-start gap-2">
            <NetworkButton company={company} role={role} url={href} href={`/pipeline/saved?${new URLSearchParams({ url: href, company, role })}`} />
            <EvaluateSavedButton url={href} company={company} role={role} />
          </div>
        )}
      </div>
      <dl className="mt-6 divide-y divide-border rounded-2xl border border-border">
        {facts.filter(([, v]) => v).map(([label, value]) => (
          <div key={label} className="flex gap-4 px-4 py-2.5 text-sm">
            <dt className="w-32 shrink-0 text-xs font-medium uppercase tracking-wide text-faint">{label}</dt>
            <dd className="text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-text hover:underline">
          {t("Open posting")} ({postingLabel(href)}) <ExternalLink className="size-3.5" />
        </a>
      )}
      {href && <RecruitersCard {...contactsCard(careerOpsRoot(), { n: "", url: href, company: job?.company || one(params.company), role })} yourEmail={readYourEmail(careerOpsRoot())} className="mt-6" />}
      {/* Only postings the scan put in the inbox are fetched: the URL comes from the query string. */}
      {job && href && (
        <section className="mt-6 rounded-2xl border border-border">
          <h2 className="border-b border-border px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-faint">{t("Job description")}</h2>
          <Suspense fallback={<p className="px-4 py-3 text-sm text-muted">{t("Fetching the job description…")}</p>}>
            <SavedJd url={href} />
          </Suspense>
        </section>
      )}
      <p className="mt-6 text-xs text-faint">{t("Not scored yet. Evaluate it to get a full report and move it to Evaluated.")}</p>
    </PageFrame>
  );
}

// ponytail: per-process cache, lost on server restart; write a jds/ capture if refetching gets slow.
const jdCache = new Map<string, Promise<{ text: string | null; closedEvidence: string | null }>>();

async function SavedJd({ url }: { url: string }) {
  const t = await getT();
  let pending = jdCache.get(url);
  if (!pending) {
    pending = prefetchJd(url, runCoreCli);
    jdCache.set(url, pending);
  }
  const { text, closedEvidence } = await pending;
  if (!text) jdCache.delete(url); // a miss may be a slow board: try again next visit
  if (closedEvidence) return <p className="px-4 py-3 text-sm text-red-700 dark:text-red-400">{t("This posting looks closed: {evidence}", { evidence: closedEvidence })}</p>;
  if (!text) return <p className="px-4 py-3 text-sm text-muted">{t("Could not read the job description from this board. Open the posting to read it.")}</p>;
  // Plain text, rendered escaped: posting content is untrusted.
  return <div className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-foreground">{text}</div>;
}
