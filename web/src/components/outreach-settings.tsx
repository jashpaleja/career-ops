"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { GmailIcon, LinkedInIcon, LinkedInPremiumIcon } from "@/components/channel-icons";
import { useT } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { PROMPT_MAX, type Channel } from "@/lib/outreach.mjs";

/**
 * Save, then refresh every page's data. Not a browser reload: that would stop
 * running searches and drop unsaved text elsewhere on the Config page.
 */
function useSave() {
  const t = useT();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const save = async (change: Record<string, unknown>) => {
    setState("saving");
    setError("");
    try {
      const res = await fetch("/api/outreach-settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
      router.refresh();
      setState("saved");
      setTimeout(() => setState("idle"), 2000);
      return true;
    } catch (e) {
      setError(t("Not saved: {reason}", { reason: e instanceof Error ? e.message : String(e) }));
      setState("idle");
      return false;
    }
  };
  return { state, error, save };
}

/** Yes or No: decides how long a LinkedIn connection note may be. */
export function LinkedInPremiumSetting({ saved }: { saved: boolean }) {
  const t = useT();
  const [on, setOn] = useState(saved);
  const { state, error, save } = useSave();
  const toggle = async () => {
    setOn(!on);
    if (!(await save({ linkedinPremium: !on }))) setOn(on);
  };
  return (
    <div className="mt-8">
      <p id="linkedin-premium" className="mb-1 flex items-center gap-2 text-sm font-medium text-foreground">
        <LinkedInPremiumIcon /> {t("Do you have LinkedIn Premium?")}
      </p>
      <p id="linkedin-premium-hint" className="mb-3 text-xs text-faint">
        {t("Connection requests can be 300 characters with Premium and 200 without it. New messages are written to fit.")}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="linkedin-premium"
          aria-describedby="linkedin-premium-hint"
          disabled={state === "saving"}
          onClick={toggle}
          className="inline-flex cursor-pointer items-center gap-3 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand max-sm:min-h-[44px]"
        >
          <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-surface-hover")}>
            <span className={cn("absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[1.375rem]" : "translate-x-0.5")} />
          </span>
          <span className="text-sm font-medium text-foreground">{on ? t("Yes") : t("No")}</span>
        </button>
        <span role="status" className="text-xs text-muted">{state === "saved" ? t("Saved") : ""}</span>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}

/** The two message prompts, each with its own Save. */
export function OutreachPrompts({ prompts, defaults }: { prompts: Record<Channel, string>; defaults: Record<Channel, string> }) {
  const t = useT();
  return (
    <section className="mx-auto max-w-2xl px-6 pb-16">
      <h2 className="font-display text-xl tracking-tight text-landing">{t("Message prompts")}</h2>
      <p className="mt-1 text-sm text-muted">
        {t("What the AI is told when you press Generate on a contact. It always gets your CV, your profile, the position and the person too, and it may not invent facts about you.")}
      </p>
      <PromptEditor channel="email" label={t("Email")} icon={<GmailIcon className="h-3.5 w-[1.15rem]" />} saved={prompts.email} fallback={defaults.email} />
      <PromptEditor channel="linkedin" label={t("Connection Request")} icon={<LinkedInIcon />} saved={prompts.linkedin} fallback={defaults.linkedin} />
    </section>
  );
}

function PromptEditor({ channel, label, icon, saved, fallback }: { channel: Channel; label: string; icon: React.ReactNode; saved: string; fallback: string }) {
  const t = useT();
  const [text, setText] = useState(saved);
  const { state, error, save } = useSave();
  const id = `prompt-${channel}`;
  return (
    <form
      className="mt-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save({ channel, prompt: text }) && !text.trim()) setText(fallback);
      }}
    >
      <label htmlFor={id} className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">{icon} {label}</label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={PROMPT_MAX}
        rows={8}
        aria-describedby={`${id}-hint`}
        className="w-full resize-y rounded-xl border border-border bg-surface/60 px-4 py-3 text-sm leading-relaxed outline-none transition-colors focus:border-brand/50"
      />
      <div className="mt-2 flex items-center gap-3">
        <button type="submit" disabled={state === "saving"} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand px-5 py-2 text-sm font-medium text-brand-foreground transition-colors hover:bg-brand-200 disabled:opacity-60 max-sm:min-h-[44px]">
          {state === "saved" && <Check className="size-4" />} {state === "saved" ? t("Saved") : t("Save")}
        </button>
        <span id={`${id}-hint`} className="text-xs text-faint">
          {channel === "linkedin" ? t("The character limit comes from the Premium setting above. Save it blank to go back to the original.") : t("Save it blank to go back to the original.")}
        </span>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-400">{error}</p>}
    </form>
  );
}
