import Link from "next/link";
import { Logo } from "@startups/ui/ui";
import { LegalFooter } from "@startups/ui/legal";
import { Warm } from "@startups/ui/warm";
import { ICON, NAME } from "@/lib/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 grid lg:grid-cols-2">
      <Warm />
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <header><Link href="/" aria-label={`${NAME} home`}><Logo name={NAME} icon={ICON} /></Link></header>
        <div className="flex-1 flex items-center">
          <main id="main" className="w-full max-w-sm mx-auto py-10">{children}</main>
        </div>
        <LegalFooter className="mt-0" />
      </div>
      <aside className="hidden lg:flex flex-col justify-end bg-ink text-white p-12">
        <p className="text-2xl leading-snug font-medium max-w-md">{"Send professional invoices, track who has paid, and chase late payers automatically."}</p>
        <ul className="mt-8 space-y-2 text-sm text-white/70">
          <li>Professional invoices in minutes</li>
          <li>Automatic payment reminders</li>
          <li>Know your real profit</li>
        </ul>
      </aside>
    </div>
  );
}
