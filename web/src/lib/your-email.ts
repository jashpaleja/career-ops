import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "@/lib/core/safe-write";
import { EMAIL } from "@/lib/network-recruiters.mjs";

// data/your-email.json (user layer, not in git): "Your Email" on the Config page,
// the Google account the Gmail buttons write from. Not the contact email on the CV,
// which is candidate.email in config/profile.yml.
const fileOf = (root: string) => path.join(root, "data", "your-email.json");

/** The saved address, "" when it was saved blank, or null when none was saved or the file is unusable. */
export function readYourEmail(root: string): string | null {
  try {
    const { email } = JSON.parse(fs.readFileSync(fileOf(root), "utf8")) as { email?: unknown };
    return typeof email === "string" && (email === "" || EMAIL.test(email)) ? email : null;
  } catch {
    return null; // Gmail then opens the default account, so a bad file must not take a page down
  }
}

export function saveYourEmail(root: string, email: string): void {
  atomicWrite(fileOf(root), `${JSON.stringify({ email }, null, 2)}\n`);
}
