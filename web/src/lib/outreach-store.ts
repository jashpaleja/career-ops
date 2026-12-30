import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "@/lib/core/safe-write";
import { sameNetworkJob } from "@/lib/network-recruiters.mjs";
import { findMessage, type OutreachMessage } from "@/lib/outreach.mjs";

// data/outreach.json (user layer, not in git): the messages written for a contact
// about one position. Apart from data/network.json, so a new contact search or a
// job that was never searched cannot lose or hide them.
const fileOf = (root: string) => path.join(root, "data", "outreach.json");

function readAll(root: string): OutreachMessage[] {
  try {
    const { messages } = JSON.parse(fs.readFileSync(fileOf(root), "utf8")) as { messages?: unknown };
    return Array.isArray(messages) ? (messages as OutreachMessage[]) : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err; // a broken file must not read as "nothing written yet" and be overwritten
  }
}

/** The messages written for one position, whichever page it was written from. */
export function readOutreach(root: string, job: { n?: string; url?: string }): OutreachMessage[] {
  return readAll(root).filter((m) => sameNetworkJob(m, job));
}

/** Store a message in place of the earlier one for the same person, position and channel. */
export function saveOutreach(root: string, message: OutreachMessage): void {
  const all = readAll(root);
  const old = findMessage(all, message);
  atomicWrite(fileOf(root), `${JSON.stringify({ messages: [...all.filter((m) => m !== old), message] }, null, 2)}\n`);
}
