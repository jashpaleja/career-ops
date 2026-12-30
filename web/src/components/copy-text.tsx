"use client";

import { useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { useT } from "@/components/i18n-provider";

/** Copy to the clipboard, with what happened for two seconds after. */
export function useCopy() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("failed"); // clipboard blocked: the caller keeps the text on screen, to copy by hand
    }
  };
  return { state, copy };
}

/** Text that copies itself when clicked. */
export function CopyText({ text, className = "" }: { text: string; className?: string }) {
  const t = useT();
  const { state, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(text)}
      title={t("Copy {text}", { text })}
      className={`inline-flex cursor-pointer items-center gap-1.5 break-all rounded text-left hover:text-brand-text hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${className}`}
    >
      {text}
      {state === "copied" && <Check className="size-3.5 shrink-0 text-emerald-800 dark:text-emerald-400" aria-hidden="true" />}
      <span role="status" className="text-xs font-normal text-muted">{state === "copied" ? t("Copied") : state === "failed" ? t("Could not copy") : ""}</span>
    </button>
  );
}

/** Icon-only copy button. */
export function CopyIconButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const t = useT();
  const { state, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(text)}
      title={state === "failed" ? t("Could not copy") : label}
      aria-label={label}
      className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${className}`}
    >
      {state === "copied" ? <Check className="size-4 text-emerald-800 dark:text-emerald-400" /> : state === "failed" ? <X className="size-4 text-red-700 dark:text-red-400" /> : <Copy className="size-4" />}
      <span role="status" className="sr-only">{state === "copied" ? t("Copied") : state === "failed" ? t("Could not copy") : ""}</span>
    </button>
  );
}
