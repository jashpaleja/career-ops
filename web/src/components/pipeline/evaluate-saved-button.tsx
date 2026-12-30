"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import { useJobs } from "@/components/jobs/job-store";
import { useEvaluationOptions } from "@/components/evaluation-options";
import { CostBadge } from "@/components/cost/cost-badge";
import { evaluationNeedsReview } from "@/lib/job-gate.mjs";
import { canScoreInboxJob, inboxScoreTarget } from "@/lib/inbox-score-target.mjs";
import { SHORTLIST_KEY } from "@/components/pipeline/saved-jobs";
import type { ShortItem } from "@/components/inbox/shortlist-tray";
import { useT } from "@/components/i18n-provider";

const pill = "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors max-sm:min-h-[44px]";

/** Evaluate a saved job: the same evaluate run as the inbox's "Score shortlist".
 *  The run writes the report and the tracker row (Evaluated), so the job leaves
 *  the saved list for its real tracker row. */
export function EvaluateSavedButton({ url, company, role }: { url: string; company: string; role: string }) {
  const t = useT();
  const { jobs, ready, startJob } = useJobs();
  const { sections } = useEvaluationOptions();
  // Latest evaluate run for this posting, as the inbox looks it up.
  const run = useMemo(
    () => jobs.filter((j) => j.kind === "evaluate" && j.input === url).sort((a, b) => b.startedAt - a.startedAt)[0],
    [jobs, url],
  );
  const scored = run
    ? { jobId: run.id, running: run.status === "running", score: run.result?.score ?? null, reportN: run.reportN, needsReview: evaluationNeedsReview(run) }
    : null;
  const target = inboxScoreTarget(scored);

  const evaluate = () => {
    startJob({ title: t("Score · {company}", { company }), subtitle: role, kind: "evaluate", input: url, page: "/pipeline", evaluationSections: sections });
    // Same as the shortlist tray: a job sent to scoring leaves the saved list.
    try {
      const saved = JSON.parse(localStorage.getItem(SHORTLIST_KEY) ?? "[]") as ShortItem[];
      localStorage.setItem(SHORTLIST_KEY, JSON.stringify(saved.filter((s) => s.url !== url)));
    } catch { /* storage blocked: the row stays until scored from the inbox */ }
  };

  if (!ready) return null;
  if (scored?.running && target.href) {
    return (
      <Link href={target.href} className={`${pill} border border-border text-muted hover:text-foreground`}>
        <Loader2 className="size-4 animate-spin" /> {t("Evaluating…")}
      </Link>
    );
  }
  if (target.href && !canScoreInboxJob(scored)) {
    return (
      <Link href={target.href} className={`${pill} bg-brand text-brand-foreground hover:opacity-90`}>
        {scored?.needsReview ? t("Review evaluation") : t("Open evaluation")}
      </Link>
    );
  }
  return (
    <button type="button" onClick={evaluate} title={t("Runs a real A–F evaluation. Uses tokens.")} className={`${pill} bg-brand text-brand-foreground hover:opacity-90`}>
      <Sparkles className="size-4" /> {t("Evaluate")} <CostBadge kind="spend" size="xs" />
    </button>
  );
}
