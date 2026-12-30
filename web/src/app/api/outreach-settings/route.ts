import { careerOpsRoot } from "@/lib/career-ops";
import { readJsonObject } from "@/lib/json-body";
import { PROMPT_MAX } from "@/lib/outreach.mjs";
import { saveOutreachSettings } from "@/lib/outreach-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Save one setting from the Config page: { linkedinPremium } or { channel, prompt }. A blank prompt goes back to the default. */
export async function POST(req: Request) {
  const body = await readJsonObject<{ linkedinPremium?: unknown; channel?: unknown; prompt?: unknown }>(req);
  let change: Parameters<typeof saveOutreachSettings>[1];
  if (typeof body?.linkedinPremium === "boolean") {
    change = { linkedinPremium: body.linkedinPremium };
  } else if ((body?.channel === "email" || body?.channel === "linkedin") && typeof body.prompt === "string") {
    const prompt = body.prompt.replace(/\r\n?/g, "\n").trim();
    if (prompt.length > PROMPT_MAX) return Response.json({ error: `the prompt is longer than ${PROMPT_MAX} characters` }, { status: 400 });
    change = { prompts: { [body.channel]: prompt } };
  } else {
    return Response.json({ error: "nothing to save" }, { status: 400 });
  }
  try {
    saveOutreachSettings(careerOpsRoot(), change);
  } catch (err) {
    return Response.json({ error: `data/outreach-settings.json could not be read or written: ${(err as Error).message}` }, { status: 500 });
  }
  return Response.json({ ok: true });
}
