import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink, Logo } from "./ui";
import { LegalFooter } from "./legal";
import { Warm } from "./warm";

export type MarketingProps = {
  name: string;
  icon: string;
  eyebrow: string;
  headline: string;
  sub: string;
  preview: ReactNode;
  problems: [string, string][];
  featuresTitle: string;
  features: [string, string][];
  faq: [string, string][];
};

/** Shared product website layout: hero, problem, features, FAQ. Copy is per product. */
export function MarketingPage(p: MarketingProps) {
  return (
    <div className="flex-1">
      <Warm />
      <header className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Logo name={p.name} icon={p.icon} />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2 text-sm">
          <a href="#faq" className="hidden sm:inline px-3 py-2 text-ink-2 hover:text-ink">FAQ</a>
          <Link href="/login" className="px-3 py-2 text-ink-2 hover:text-ink">Log in</Link>
          <ButtonLink href="/signup" size="sm">Get started</ButtonLink>
        </nav>
      </header>

      <main id="main">
      <section className="max-w-6xl mx-auto px-6 pt-14 sm:pt-20 pb-16 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
        <div>
          <p className="text-sm font-medium text-brand">{p.eyebrow}</p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] mt-3">{p.headline}</h1>
          <p className="text-lg text-ink-2 mt-5 max-w-xl">{p.sub}</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <ButtonLink href="/signup">Get started free</ButtonLink>
            <ButtonLink href="#features" variant="secondary">See how it works</ButtonLink>
          </div>
          <p className="text-xs text-ink-3 mt-3">Free and open source.</p>
        </div>
        <div className="rounded-xl border border-line bg-card shadow-[0_1px_0_#e4e2dc,0_20px_40px_-24px_rgba(22,24,29,.25)] overflow-hidden">
          {p.preview}
        </div>
      </section>

      <section className="border-y border-line bg-card">
        <div className="max-w-6xl mx-auto px-6 py-14 grid md:grid-cols-3 gap-8">
          {p.problems.map(([t, b]) => (
            <div key={t}><h2 className="font-semibold">{t}</h2><p className="text-sm text-ink-2 mt-2">{b}</p></div>
          ))}
        </div>
      </section>

      <section id="features" className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-semibold tracking-tight max-w-xl">{p.featuresTitle}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line border border-line rounded-xl overflow-hidden mt-10">
          {p.features.map(([t, b]) => (
            <div key={t} className="bg-card p-6"><h3 className="font-semibold">{t}</h3><p className="text-sm text-ink-2 mt-2">{b}</p></div>
          ))}
        </div>
      </section>

      <section id="faq" className="max-w-3xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Questions</h2>
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {p.faq.map(([q, a]) => (
            <div key={q} className="py-5"><dt className="font-medium">{q}</dt><dd className="text-sm text-ink-2 mt-2">{a}</dd></div>
          ))}
        </dl>
        <div className="mt-14 text-center"><ButtonLink href="/signup">Create your free account</ButtonLink></div>
      </section>

      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap justify-between gap-4 text-sm text-ink-3">
          <Logo name={p.name} icon={p.icon} className="text-ink" />
          <p>{p.name}</p>
        </div>
        <div className="max-w-6xl mx-auto px-6 pb-8"><LegalFooter className="mt-0 pt-4" /></div>
      </footer>
    </div>
  );
}
