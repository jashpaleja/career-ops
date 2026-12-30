"use client";

import { useId, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2, Sparkles, X } from "lucide-react";
import { CopyIconButton, CopyText } from "@/components/copy-text";
import { CostBadge } from "@/components/cost/cost-badge";
import { GmailIcon, LinkedInIcon } from "@/components/channel-icons";
import { useJobs } from "@/components/jobs/job-store";
import { useT } from "@/components/i18n-provider";
import { Modal } from "@/components/ui/modal";
import { findMessage, type Channel, type OutreachMessage } from "@/lib/outreach.mjs";

/** The position a message is about. */
export type OutreachTarget = { n: string; url: string; company: string; role: string };
type Person = { name: string; title: string; linkedin: string };

/** The email and the LinkedIn connection note for one contact about one position. */
export function OutreachDialog({ person, target, messages, noteMax, initialChannel, onClose }: { person: Person; target: OutreachTarget; messages: OutreachMessage[]; noteMax: number; initialChannel: Channel; onClose: () => void }) {
  const t = useT();
  const id = useId();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const { jobs, startJob } = useJobs();
  const [channel, setChannel] = useState<Channel>(initialChannel);

  const wanted = { n: target.n, url: target.url, name: person.name, linkedin: person.linkedin, channel };
  const message = findMessage(messages, wanted);
  const runs = jobs.filter((j) => j.kind === "outreach" && j.brief).map((j) => ({ ...j, n: j.brief!.n, url: j.brief!.url, name: j.brief!.name, linkedin: j.brief!.linkedin, channel: j.brief!.channel }));
  const run = findMessage(runs, wanted); // the job list is newest first
  // Just finished: the page is still re-reading the saved message.
  const writing = run?.status === "running" || (run?.status === "done" && Date.now() - (run.endedAt ?? 0) < 5000);

  const generate = () => startJob({
    title: channel === "email" ? t("Email · {name}", { name: person.name }) : t("LinkedIn note · {name}", { name: person.name }),
    subtitle: [target.role, target.company].filter(Boolean).join(" · "),
    kind: "outreach",
    input: target.company,
    page: query ? `${pathname}?${query}` : pathname,
    brief: { ...wanted, role: target.role },
  });

  const tabs: { key: Channel; label: string; icon: React.ReactNode }[] = [
    { key: "email", label: t("Email"), icon: <GmailIcon className="h-3.5 w-[1.15rem] shrink-0" /> },
    { key: "linkedin", label: t("Connection Req."), icon: <LinkedInIcon className="size-4 shrink-0" /> },
  ];

  return (
    <Modal isOpen onClose={onClose} labelledBy={`${id}-title`} panelClassName="max-w-xl">
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="font-display text-xl tracking-tight text-landing">{person.name}</h2>
          {person.title && <p className="text-sm text-muted">{person.title}</p>}
          <p className="mt-1 text-xs text-faint">{t("About: {position}", { position: [target.role, target.company].filter(Boolean).join(" · ") })}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("Close")} className="ml-auto inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>

      <div role="group" aria-label={t("Message type")} className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-border p-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={channel === tab.key}
            onClick={() => setChannel(tab.key)}
            className={`inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${channel === tab.key ? "bg-brand-soft text-brand-text" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {message ? (
        <div key={channel} className="relative mt-4 rounded-xl border border-border p-4 pr-12">
          <CopyIconButton text={message.text} label={t("Copy the message")} className="absolute right-2 top-2" />
          {message.subject && (
            <p className="mb-3 flex flex-wrap items-baseline gap-x-2 border-b border-border pb-3 text-sm">
              <span className="text-xs text-faint">{t("Subject")}</span>
              <CopyText text={message.subject} className="break-words font-medium text-foreground" />
            </p>
          )}
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{message.text}</p>
          {message.channel === "linkedin" && (
            <p className={`mt-3 text-xs tabular-nums ${message.text.length > noteMax ? "text-red-700 dark:text-red-400" : "text-faint"}`}>
              {t("{n} of {max} characters", { n: message.text.length, max: noteMax })}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border p-6 text-center">
          {writing ? (
            <p role="status" className="inline-flex items-center gap-2 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" /> {t("Writing the message. You can close this window.")}
            </p>
          ) : (
            <>
              <p className="text-sm text-muted">{t("No message for this position yet.")}</p>
              <button
                type="button"
                onClick={generate}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-brand/40 px-4 py-1.5 text-sm font-medium text-brand-text transition-colors hover:bg-brand-soft max-sm:min-h-[44px]"
              >
                <Sparkles className="size-4" /> {t("Generate")} <CostBadge kind="spend" size="xs" />
              </button>
              {run?.status === "error" && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{run.steps.at(-1)?.label}</p>}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
