import { ContactsTable } from "@/components/contacts-table";
import { PageFrame } from "@/components/page-frame";
import { careerOpsRoot } from "@/lib/career-ops";
import { allContacts } from "@/lib/contacts.mjs";
import { readNetwork } from "@/lib/network-store";
import { readYourEmail } from "@/lib/your-email";

export const dynamic = "force-dynamic";
export const metadata = { title: "Contacts" };

export default function ContactsPage() {
  const root = careerOpsRoot();
  return (
    <PageFrame width="wide">
      <ContactsTable rows={allContacts(readNetwork(root))} yourEmail={readYourEmail(root) ?? ""} />
    </PageFrame>
  );
}
