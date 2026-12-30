import fs from "node:fs";
import path from "node:path";

// The data/ files behind the Network, Contacts, message and Your Email features,
// as they look before anything is saved. Personal data stays out of git, so a new
// computer has none of them.
const EMPTY: Record<string, unknown> = {
  "network.json": { jobs: [] },
  "outreach.json": { messages: [] },
  "outreach-settings.json": { linkedinPremium: false, prompts: { email: "", linkedin: "" } },
  "your-email.json": {}, // no "email": "" would mean it was saved blank
};

/** Create the ones that are missing. Never changes a file that exists. */
export function createFirstRunFiles(root: string): void {
  if (!fs.existsSync(root)) return; // a mistyped data root must not become a new folder
  const dir = path.join(root, "data");
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, empty] of Object.entries(EMPTY)) {
    try {
      fs.writeFileSync(path.join(dir, name), `${JSON.stringify(empty, null, 2)}\n`, { flag: "wx" });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
    }
  }
}
