import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "@/lib/core/safe-write";
import { DEFAULT_PROMPTS, noteMax, type Channel } from "@/lib/outreach.mjs";

// data/outreach-settings.json (user layer, not in git): from the Config page, whether
// the user has LinkedIn Premium and their own wording of the two message prompts.
export type OutreachSettings = { linkedinPremium: boolean; prompts: Record<Channel, string> };

const fileOf = (root: string) => path.join(root, "data", "outreach-settings.json");

/** What is saved. A prompt that is "" uses the default one. */
function readSaved(root: string): OutreachSettings {
  let saved: { linkedinPremium?: unknown; prompts?: Partial<Record<Channel, unknown>> } = {};
  try {
    saved = JSON.parse(fs.readFileSync(fileOf(root), "utf8")) ?? {};
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err; // a broken file must not be overwritten with defaults
  }
  const prompt = (channel: Channel) => {
    const text = saved.prompts?.[channel];
    return typeof text === "string" ? text : "";
  };
  return { linkedinPremium: saved.linkedinPremium === true, prompts: { email: prompt("email"), linkedin: prompt("linkedin") } };
}

/** The settings in use, with the default prompts filled in. */
export function readOutreachSettings(root: string): OutreachSettings {
  const { linkedinPremium, prompts } = readSaved(root);
  return { linkedinPremium, prompts: { email: prompts.email || DEFAULT_PROMPTS.email, linkedin: prompts.linkedin || DEFAULT_PROMPTS.linkedin } };
}

/** The character limit for a page to show. A broken file must not take the page down. */
export function readNoteMax(root: string): number {
  try {
    return noteMax(readSaved(root).linkedinPremium);
  } catch {
    return noteMax(false);
  }
}

/** Change the given settings and keep the others. A default prompt is saved as "", so later defaults still apply. */
export function saveOutreachSettings(root: string, change: { linkedinPremium?: boolean; prompts?: Partial<Record<Channel, string>> }): void {
  const saved = readSaved(root);
  const prompts = { ...saved.prompts, ...change.prompts };
  for (const channel of ["email", "linkedin"] as const) if (prompts[channel] === DEFAULT_PROMPTS[channel]) prompts[channel] = "";
  atomicWrite(fileOf(root), `${JSON.stringify({ linkedinPremium: change.linkedinPremium ?? saved.linkedinPremium, prompts }, null, 2)}\n`);
}
