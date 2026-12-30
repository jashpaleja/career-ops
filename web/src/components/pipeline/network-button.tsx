"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Users } from "lucide-react";
import { useJobs } from "@/components/jobs/job-store";
import { CostBadge } from "@/components/cost/cost-badge";
import { sameNetworkJob } from "@/lib/network-recruiters.mjs";
import { useT } from "@/components/i18n-provider";

const pill = "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors max-sm:min-h-[44px]";

/** Network: put this job in the Network stage and search for recruiters at its company. */
export function NetworkButton({ company, role, url = "", n = "", href }: { company: string; role: string; url?: string; n?: string; href: string }) {
  const t = useT();
  const router = useRouter();
  const { jobs, startJob } = useJobs();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = useMemo(
    () => jobs.filter((j) => j.kind === "network" && j.brief && sameNetworkJob(j.brief, { n, url })).sort((a, b) => b.startedAt - a.startedAt)[0],
    [jobs, n, url],
  );

  const network = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/network", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ company, role, url, n, href }),
      });
      const data = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
      if (!res.ok || !data.key) throw new Error(data.error ?? `HTTP ${res.status}`);
      startJob({ title: t("Network · {company}", { company }), subtitle: role, kind: "network", input: company, page: "/pipeline?tab=NETWORK", brief: { key: data.key, role, url, n } });
      router.refresh(); // the job is in the Network stage now
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (run?.status === "running") {
    return (
      <Link href={`/jobs/${run.id}`} className={`${pill} border border-border text-muted hover:text-foreground`}>
        <Loader2 className="size-4 animate-spin" /> {t("Finding contacts…")}
      </Link>
    );
  }
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="inline-flex items-center gap-2">
        {run?.status === "done" && (
          <Link href="/pipeline?tab=NETWORK" className="text-sm text-brand-text hover:underline">{t("View in Network")}</Link>
        )}
        <button
          type="button"
          onClick={network}
          disabled={busy}
          title={t("Adds this job to Network and searches the web for the likely hiring manager, recruiters and other people at {company} worth contacting about this role. Uses tokens.", { company })}
          className={`${pill} border border-brand/40 text-brand-text hover:bg-brand-soft disabled:opacity-60`}
        >
          <Users className="size-4" /> {run ? t("Search again") : t("Network")} <CostBadge kind="spend" size="xs" />
        </button>
      </span>
      {error && <span role="alert" className="text-xs text-red-700 dark:text-red-400">{error}</span>}
    </span>
  );
}
