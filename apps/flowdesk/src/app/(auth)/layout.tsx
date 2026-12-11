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
        <p className="text-2xl leading-snug font-medium max-w-md">{"Turn web forms and webhooks into emails, tasks and calls to your other tools: no code, with a full log of every run."}</p>
        <ul className="mt-8 space-y-2 text-sm text-white/70">
          <li>Forms and webhooks in, actions out</li>
          <li>Every run logged and retryable</li>
          <li>Tasks your team can tick off</li>
        </ul>
      </aside>
    </div>
  );
}
