import { careerOpsRoot } from "@/lib/career-ops";
import { readJsonObject } from "@/lib/json-body";
import { EMAIL } from "@/lib/network-recruiters.mjs";
import { saveYourEmail } from "@/lib/your-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Save "Your Email" from the Config page to data/your-email.json. Blank clears it. */
export async function POST(req: Request) {
  const body = await readJsonObject<{ email?: unknown }>(req);
  const email = typeof body?.email === "string" ? body.email.trim() : null;
  if (email === null || email.length > 254 || (email && !EMAIL.test(email))) {
    return Response.json({ error: "not a valid email address" }, { status: 400 });
  }
  try {
    saveYourEmail(careerOpsRoot(), email);
  } catch (err) {
    return Response.json({ error: `data/your-email.json could not be written: ${(err as Error).message}` }, { status: 500 });
  }
  return Response.json({ ok: true });
}
