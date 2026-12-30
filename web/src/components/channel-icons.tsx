import { Sparkles } from "lucide-react";

/** mono: one color, from the text color around it, with nothing behind it. */
export function LinkedInIcon({ mono = false, className = "size-4" }: { mono?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {!mono && <rect x="1" y="1" width="22" height="22" rx="2" fill="#fff" />}
      <path fill={mono ? "currentColor" : "#0a66c2"} d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

/** The gold "in" that marks LinkedIn Premium. */
export function LinkedInPremiumIcon({ className = "size-5 shrink-0" }: { className?: string }) {
  return (
    <span className="inline-flex text-[#c37d16] dark:text-[#e7a33e]">
      <LinkedInIcon mono className={className} />
    </span>
  );
}

export function GmailIcon({ mono = false, className = "h-3 w-4" }: { mono?: boolean; className?: string }) {
  return (
    <svg viewBox="52 42 88 66" className={`${className} ${mono ? "[&>path]:fill-current" : ""}`} aria-hidden="true">
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#ea4335" fillOpacity={mono ? 0.55 : 1} d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </svg>
  );
}

/** Golden channel icon with an AI sparkle: a message for this channel is already written. */
export function WrittenIcon({ channel }: { channel: "email" | "linkedin" }) {
  return (
    <span className="relative inline-flex pr-1.5 pt-1 text-[#b8860b] dark:text-[#e8b923]">
      {channel === "email" ? <GmailIcon mono /> : <LinkedInIcon mono className="size-3.5" />}
      <Sparkles className="absolute -right-0.5 -top-0.5 size-2.5" fill="currentColor" aria-hidden="true" />
    </span>
  );
}
