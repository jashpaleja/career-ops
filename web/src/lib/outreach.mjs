// Messages to a contact about one position: an email, or the note on a LinkedIn
// connection request. The "outreach" worker writes one and ends with a JSON
// object; it is checked and capped here before it is stored.

import { dedupeContacts, sameNetworkJob } from "./network-recruiters.mjs";

/** @typedef {"email" | "linkedin"} Channel */
/**
 * @typedef {{ n: string, url: string, company: string, role: string, name: string, linkedin: string,
 *   channel: Channel, subject: string, text: string, createdAt: string }} OutreachMessage
 */

/** LinkedIn's character limit for a connection note: modes/contacto.md. @param {boolean} premium */
export const noteMax = (premium) => (premium ? 300 : 200);

export const PROMPT_MAX = 4000;

/**
 * The part of each prompt the user can change on the Config page. What to read,
 * the facts rule, the character limit and the reply format stay in run-prompts.mjs.
 * @type {Record<Channel, string>}
 */
export const DEFAULT_PROMPTS = {
  email: `Use the hr_application structure from modes/email.md when this person recruits, otherwise cold_application.
Greet the person by first name, and sign with the candidate's name.
Name the position, and tie it to one or two real facts about the candidate.
Keep the body under 170 words.
Offer to send the CV. Do not say that one is attached, and skip the attachment checklist.`,
  linkedin: `Follow Step 4's framework in modes/contacto.md for this person's type (Recruiter, Hiring Manager or Peer), and its Message rules.
Name the position, and tie it to one or two real facts about the candidate.`,
};

/** @param {unknown} v @param {number} cap */
const clean = (v, cap) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, cap) : "");

/**
 * Read the worker's final JSON object. Narration before it is ignored.
 * @param {string} text the worker's assistant text
 * @param {Channel} channel
 * @returns {{ subject: string, text: string } | null} null when there is no usable message
 */
export function parseOutreachResult(text, channel) {
  const s = String(text ?? "");
  const start = [...s.matchAll(/\{\s*"subject"\s*:/g)].at(-1)?.index;
  if (start === undefined) return null;
  let raw;
  try { raw = JSON.parse(s.slice(start, s.lastIndexOf("}") + 1)); } catch { return null; }
  const subject = channel === "email" ? clean(raw.subject, 200).replace(/\s+/g, " ") : "";
  // Not cut to noteMax: half a sentence is worse than a count shown as too long.
  const message = clean(raw.message, channel === "email" ? 5000 : 1000);
  return message && (channel === "linkedin" || subject) ? { subject, text: message } : null;
}

/** @param {{ name: string, linkedin: string }} a @param {{ name: string, linkedin: string }} b */
export const samePerson = (a, b) => dedupeContacts([a, b]).length === 1;

/**
 * This person's message for this position. The same person at another position has their own.
 * @template {{ n?: string, url?: string, name: string, linkedin: string, channel: string }} T
 * @param {T[]} messages
 * @param {{ n?: string, url?: string, name: string, linkedin: string, channel: Channel }} wanted
 * @returns {T | undefined}
 */
export function findMessage(messages, wanted) {
  return messages.find((m) => m.channel === wanted.channel && sameNetworkJob(m, wanted) && samePerson(m, wanted));
}
