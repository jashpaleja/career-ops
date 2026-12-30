"use client";

import { useEffect, useState } from "react";
import type { Application } from "@/lib/career-ops";
import type { ShortItem } from "@/components/inbox/shortlist-tray";

// Same key the inbox writes its shortlist under (inbox-triage.tsx).
export const SHORTLIST_KEY = "career-ops:shortlist";

/** The inbox shortlist ("Saved" jobs). Per browser, read once on mount. */
export function useSavedJobs(): ShortItem[] {
  const [saved, setSaved] = useState<ShortItem[]>([]);
  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SHORTLIST_KEY) ?? "[]") as unknown;
      if (Array.isArray(parsed)) setSaved(parsed.filter((s): s is ShortItem => typeof s?.url === "string"));
    } catch { /* storage blocked or bad JSON: nothing saved */ }
  }, []);
  return saved;
}

export function savedJobHref(job: ShortItem): string {
  const q = new URLSearchParams({ url: job.url, company: job.company ?? "", role: job.role ?? "" });
  return `/pipeline/saved?${q}`;
}

/** A saved job as a tracker-table row: fields the inbox does not have stay empty. */
export function savedJobRow(job: ShortItem): Application {
  return {
    n: "", date: "", company: job.company ?? "", via: "", role: job.role ?? "", location: "",
    score: "", status: "Saved", pdf: "", report: "", applyLink: "", followUp: "", notes: "",
    url: job.url, savedHref: savedJobHref(job),
  };
}
