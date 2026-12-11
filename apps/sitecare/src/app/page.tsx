import { LegalFooter } from "@startups/ui/legal";
import Link from "next/link";
import { Warm } from "@startups/ui/warm";
import { ButtonLink, Logo, StatusDot } from "@startups/ui/ui";

const SAMPLE = [
  { name: "Acme Bakery", host: "acmebakery.com", platform: "WordPress", status: "up", uptime: "99.98%", ssl: "61d" },
  { name: "Northwind Legal", host: "northwindlegal.co.uk", platform: "Webflow", status: "up", uptime: "100%", ssl: "12d" },
  { name: "Kiko Studio", host: "kiko.studio", platform: "Shopify", status: "down", uptime: "99.41%", ssl: "203d" },
  { name: "Harbor Dental", host: "harbordental.com", platform: "Custom", status: "up", uptime: "99.99%", ssl: "88d" },
];

const FEATURES = [
  ["Any platform", "WordPress, Webflow, Shopify, Wix, Squarespace, Framer or custom code. We monitor it from the outside, so there's no plugin to install."],
  ["Uptime every 5 minutes", "Two failed checks in a row open an incident and email you. You hear when it's down and again when it recovers."],
  ["SSL and domain expiry", "We read the certificate and the registry record so you hear about a lapsing renewal while there is still time to fix it."],
  ["Maintenance log", "Record updates, backups and fixes in seconds. Each entry flows straight into the client's report."],
  ["Branded client reports", "A private link per client with uptime, response time, incidents and work done, in your colours. Print to PDF in one click."],
  ["Built for agencies", "Group sites by client, see what needs attention across your whole book, and keep care plans profitable."],
];

const FAQ = [
  ["Do I need to install anything on client sites?", "No. SiteCare checks sites over the public internet, the same way a visitor would. That's why it works on hosted platforms like Webflow and Shopify, where you can't install plugins."],
  ["How is uptime measured?", "We request each site every 5 minutes from our monitoring server. A site is marked down after two consecutive failures, which filters out one-off network blips."],
  ["Can my clients see the report without an account?", "Yes. Each client has a private, unguessable link. You can rotate it at any time."],
  ["Does it update WordPress plugins for me?", "Not yet. SiteCare focuses on monitoring and proving the value of your work. Plugin updates stay in the tools you already use, and you log them in SiteCare."],
];

const ICON = "M5 13h3l2-5 3 9 2-4h4";

export default function Home() {
  return (
    <div className="flex-1">
      <Warm />
      <header className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Logo name="SiteCare" icon={ICON} />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2 text-sm">
          <a href="#faq" className="hidden sm:inline px-3 py-2 text-ink-2 hover:text-ink">FAQ</a>
          <Link href="/login" className="px-3 py-2 text-ink-2 hover:text-ink">Log in</Link>
          <ButtonLink href="/signup" size="sm">Get started</ButtonLink>
        </nav>
      </header>

      <main id="main">
      <section className="max-w-6xl mx-auto px-6 pt-14 sm:pt-20 pb-16 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
        <div>
          <p className="text-sm font-medium text-brand">Website care for freelancers and agencies</p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] mt-3">
            Prove your care plan is worth paying for.
          </h1>
          <p className="text-lg text-ink-2 mt-5 max-w-xl">
            Monitor every client website on any platform, catch SSL and domain renewals before they bite, and send a branded monthly report that shows the work you did.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <ButtonLink href="/signup">Get started free</ButtonLink>
            <ButtonLink href="#how" variant="secondary">See how it works</ButtonLink>
          </div>
          <p className="text-xs text-ink-3 mt-3">Free and open source. Set up your first site in under a minute.</p>
        </div>
        <div className="rounded-xl border border-line bg-card shadow-[0_1px_0_#e4e2dc,0_20px_40px_-24px_rgba(22,24,29,.25)] overflow-hidden" aria-label="Product preview with sample data">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-line text-xs text-ink-3">
            <span>Sites · sample data</span><span>Checked 2m ago</span>
          </div>
          <ul className="divide-y divide-line">
            {SAMPLE.map((s) => (
              <li key={s.host} className="flex items-center gap-3 px-4 py-3">
                <StatusDot status={s.status} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{s.name}</p>
                  <p className="text-xs text-ink-3 truncate">{s.host} · {s.platform}</p>
                </div>
                <span className="num text-sm w-16 text-right">{s.uptime}</span>
                <span className={`num text-xs w-16 text-right whitespace-nowrap ${parseInt(s.ssl) <= 14 ? "text-down" : "text-ink-3"}`}>SSL {s.ssl}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y border-line bg-card">
        <div className="max-w-6xl mx-auto px-6 py-14 grid md:grid-cols-3 gap-8">
          {[
            ["Clients don't see maintenance", "When nothing breaks, clients start asking what the monthly fee is for. Care plans get cancelled."],
            ["Stacks are mixed now", "WordPress dashboards don't cover the Webflow, Shopify and custom sites in your portfolio."],
            ["Renewals slip through", "An expired certificate or domain takes a site down, and the client calls you first."],
          ].map(([t, b]) => (
            <div key={t}><h2 className="font-semibold">{t}</h2><p className="text-sm text-ink-2 mt-2">{b}</p></div>
          ))}
        </div>
      </section>

      <section id="how" className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-semibold tracking-tight max-w-xl">Everything a care plan needs, nothing it doesn&apos;t.</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-line border border-line rounded-xl overflow-hidden mt-10">
          {FEATURES.map(([t, b]) => (
            <div key={t} className="bg-card p-6"><h3 className="font-semibold">{t}</h3><p className="text-sm text-ink-2 mt-2">{b}</p></div>
          ))}
        </div>
      </section>

      <section id="faq" className="max-w-3xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Questions</h2>
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <div key={q} className="py-5"><dt className="font-medium">{q}</dt><dd className="text-sm text-ink-2 mt-2">{a}</dd></div>
          ))}
        </dl>
        <div className="mt-14 text-center">
          <ButtonLink href="/signup">Create your free account</ButtonLink>
        </div>
      </section>

      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-wrap justify-between gap-4 text-sm text-ink-3">
          <Logo name="SiteCare" icon={ICON} className="text-ink" />
          <p>SiteCare</p>
        </div>
        <div className="max-w-6xl mx-auto px-6 pb-8"><LegalFooter className="mt-0 pt-4" /></div>
      </footer>
    </div>
  );
}
