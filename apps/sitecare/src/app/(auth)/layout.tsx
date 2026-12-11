import Link from "next/link";
import { Logo } from "@startups/ui/ui";
import { LegalFooter } from "@startups/ui/legal";
import { Warm } from "@startups/ui/warm";

const ICON = "M5 13h3l2-5 3 9 2-4h4";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 grid lg:grid-cols-2">
      <Warm />
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <header><Link href="/" aria-label="SiteCare home"><Logo name="SiteCare" icon={ICON} /></Link></header>
        <div className="flex-1 flex items-center">
          <main id="main" className="w-full max-w-sm mx-auto py-10">{children}</main>
        </div>
        <LegalFooter className="mt-0" />
      </div>
      <aside className="hidden lg:flex flex-col justify-end bg-ink text-white p-12">
        <p className="text-2xl leading-snug font-medium max-w-md">
          Your clients pay for a care plan every month. SiteCare shows them what they&apos;re paying for.
        </p>
        <ul className="mt-8 space-y-2 text-sm text-white/70">
          <li>Uptime checks every 5 minutes, on any platform</li>
          <li>SSL and domain expiry warnings before they become emergencies</li>
          <li>Branded monthly reports with your maintenance log</li>
        </ul>
      </aside>
    </div>
  );
}
