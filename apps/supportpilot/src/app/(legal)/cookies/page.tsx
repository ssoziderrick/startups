import { LegalPage, legalTitle } from "@startups/ui/legal";

export const metadata = { title: legalTitle("cookies") };

export default function Page() {
  return <LegalPage product="supportpilot" kind="cookies" />;
}
