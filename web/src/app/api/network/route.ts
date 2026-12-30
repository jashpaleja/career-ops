import { NextResponse } from "next/server";
import { careerOpsRoot } from "@/lib/career-ops";
import { readJsonObject } from "@/lib/json-body";
import { addNetworkJob } from "@/lib/network-store";
import { networkKey } from "@/lib/network-recruiters.mjs";
import { isShellSafeCompanyName } from "@/lib/run-prompts.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const str = (v: unknown, cap: number) => (typeof v === "string" ? v.trim().slice(0, cap) : "");

// The Network button: put one job in the Network stage (data/network.json).
// The recruiter search itself is a "network" worker on /api/run.
export async function POST(req: Request) {
  const body = await readJsonObject<Record<string, unknown>>(req);
  if (!body) return NextResponse.json({ error: "bad json" }, { status: 400 });
  const company = str(body.company, 80);
  const role = str(body.role, 200);
  const url = str(body.url, 2000);
  const n = str(body.n, 12);
  const href = str(body.href, 2400);
  // The company goes into the worker's prompt: same character rule as fix-portal.
  if (!isShellSafeCompanyName(company)) return NextResponse.json({ error: "That company name cannot be searched." }, { status: 400 });
  if (n && !/^\d+$/.test(n)) return NextResponse.json({ error: "bad tracker number" }, { status: 400 });
  if (url && !/^https?:\/\//i.test(url)) return NextResponse.json({ error: "url must be http(s)" }, { status: 400 });
  if (!href.startsWith("/pipeline/")) return NextResponse.json({ error: "bad detail link" }, { status: 400 });
  let key = networkKey({ n, url });
  if (!key) return NextResponse.json({ error: "a job needs a tracker number or a posting URL" }, { status: 400 });
  try {
    key = addNetworkJob(careerOpsRoot(), { key, company, role, url, n, href });
  } catch (err) {
    return NextResponse.json({ error: `data/network.json could not be written: ${(err as Error).message}` }, { status: 500 });
  }
  return NextResponse.json({ key });
}
