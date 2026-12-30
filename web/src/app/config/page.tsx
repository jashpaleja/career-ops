import { ConfigForm } from "@/components/config-form";
import { ConfigFilesSection } from "@/components/config-files-section";
import { FontSettings } from "@/components/font-settings";
import { careerOpsRoot } from "@/lib/career-ops";
import { OutreachPrompts } from "@/components/outreach-settings";
import { DEFAULT_PROMPTS } from "@/lib/outreach.mjs";
import { readOutreachSettings, type OutreachSettings } from "@/lib/outreach-settings";
import { readYourEmail } from "@/lib/your-email";

export const dynamic = "force-dynamic";

export default function ConfigPage() {
  let email: string | null = null;
  let outreach: OutreachSettings = { linkedinPremium: false, prompts: DEFAULT_PROMPTS };
  try {
    email = readYourEmail(careerOpsRoot());
  } catch {
    // the proxy already shows the refused-data-root page
  }
  try {
    outreach = readOutreachSettings(careerOpsRoot());
  } catch {
    // a broken file: show the defaults, and saving says what is wrong with it
  }
  return (
    <>
      <ConfigForm savedEmail={email} linkedinPremium={outreach.linkedinPremium} />
      <FontSettings />
      <ConfigFilesSection />
      <OutreachPrompts prompts={outreach.prompts} defaults={DEFAULT_PROMPTS} />
    </>
  );
}
