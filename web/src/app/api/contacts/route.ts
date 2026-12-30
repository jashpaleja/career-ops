import { careerOpsRoot } from "@/lib/career-ops";
import { allContacts, contactSheet } from "@/lib/contacts.mjs";
import { localISODate } from "@/lib/followups";
import { readNetwork } from "@/lib/network-store";
import { xlsx } from "@/lib/xlsx.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every saved contact as an Excel file, for the Contacts page's Download button. */
export async function GET() {
  try {
    const file = xlsx("Contacts", contactSheet(allContacts(readNetwork(careerOpsRoot()))));
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="contacts-${localISODate()}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(`The contacts could not be read: ${(err as Error).message}`, { status: 500 });
  }
}
