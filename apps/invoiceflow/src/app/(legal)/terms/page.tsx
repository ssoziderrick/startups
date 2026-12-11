import { LegalPage, legalTitle } from "@startups/ui/legal";

export const metadata = { title: legalTitle("terms") };

export default function Page() {
  return <LegalPage product="invoiceflow" kind="terms" />;
}
