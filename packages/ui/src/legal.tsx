/**
 * Legal pages shared by every product: privacy, terms and cookies.
 * Product-specific facts live in PRODUCTS below; business details come from env
 * (see @startups/platform/business). Plain-language drafts: have a lawyer review them
 * before relying on them, especially for customers outside Uganda.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { businessDetails } from "@startups/platform/business";

export const LEGAL_UPDATED = "11 December 2026";
export const TERMS_VERSION = "2026-12-11";

export type LegalKind = "privacy" | "terms" | "cookies";
export const LEGAL_LINKS: [LegalKind, string][] = [
  ["privacy", "Privacy policy"],
  ["terms", "Terms of service"],
  ["cookies", "Cookie policy"],
];

type ProductFacts = {
  name: string;
  what: string; // one line: what the service does
  accountData: string[]; // what we hold about account users and their work
  endUsers?: { who: string; data: string }; // people our customers collect data about through us
  extraProcessors?: [string, string][];
  extraTerms?: string[];
};

const PRODUCTS: Record<string, ProductFacts> = {
  sitecare: {
    name: "SiteCare",
    what: "monitors the availability, security certificates and domain registration of websites, and produces reports for the owners of those websites",
    accountData: [
      "the website addresses you add, and the results of our checks on them (status, response time, certificate and domain dates)",
      "client names and contact emails you enter, and the maintenance work you log",
    ],
    endUsers: { who: "your clients", data: "their name and email, if you add them, so that reports can be emailed to them" },
    extraTerms: [
      "You may only add websites that you own or are authorised to monitor. Our checks request each site's public pages, like a visitor would.",
      "Monitoring can miss short outages or report false alarms. Do not rely on SiteCare as your only safeguard for critical systems.",
    ],
  },
  supportpilot: {
    name: "SupportPilot",
    what: "lets businesses put an AI assistant on their website that answers visitors' questions from help articles the business writes",
    accountData: ["the help articles and assistant settings you create", "conversations between your website visitors and your assistant"],
    endUsers: {
      who: "visitors to your website who use the chat",
      data: "the messages they type, a random identifier stored in their browser so a conversation can continue, and the name, email and question they leave if they ask for a human",
    },
    extraProcessors: [["Google LLC (Gemini API, United States) or Anthropic, PBC (United States), depending on how the server is set up", "generates the assistant's answers from visitors' messages and your help articles. On Google's free tier, Google may use submitted content to improve its products, so do not put confidential information in your help articles or ask visitors to share it"]],
    extraTerms: [
      "Answers are produced by an AI model. It is instructed to answer only from your articles, but it can still be wrong. You are responsible for reviewing conversations and for what your assistant tells your customers.",
      "Do not use the assistant for medical, legal, financial or emergency advice.",
      "You must tell your website visitors, for example in your own privacy policy, that the chat is provided by SupportPilot and that messages are processed by an AI provider.",
    ],
  },
  bookflow: {
    name: "BookFlow",
    what: "gives service businesses a public booking page, and keeps their services, opening hours and bookings",
    accountData: ["your services, opening hours, booking page and payment instructions", "the bookings made with you"],
    endUsers: { who: "your clients who book through your page", data: "their name, email, phone number if you ask for it, any note they write, and their booking times" },
    extraTerms: [
      "BookFlow does not take or hold payments. Deposits are paid directly between you and your client using the instructions you provide; marking a deposit as received in BookFlow is only a record you keep.",
    ],
  },
  stockpilot: {
    name: "StockPilot",
    what: "records products, stock levels, deliveries, sales and suppliers for shops",
    accountData: ["your products, prices, stock movements, sales and supplier details"],
    extraTerms: [
      "StockPilot is a record-keeping tool, not a tax or accounting system. Check figures before using them for tax returns or official accounts.",
    ],
  },
  invoiceflow: {
    name: "InvoiceFlow",
    what: "creates and sends invoices, sends payment reminders, and records payments and expenses",
    accountData: ["your business details, invoices, payments and expenses"],
    endUsers: { who: "the clients you invoice", data: "the name, email, address and tax details you enter, and the invoices you send them" },
    extraTerms: [
      "InvoiceFlow does not collect payments for you. A payment recorded in InvoiceFlow is a note you make, not proof that money arrived.",
      "You are responsible for the content of your invoices, including tax rates and any legal wording your country requires.",
    ],
  },
  flowdesk: {
    name: "FlowDesk",
    what: "runs simple automations: when a form is submitted or data is sent to a webhook, it sends emails, creates tasks and passes the data to other systems you choose",
    accountData: ["your workflows, forms and tasks", "the data submitted to your forms and webhooks, and a log of every run"],
    endUsers: { who: "people who fill in your forms or whose data you send to FlowDesk", data: "whatever your forms ask for, for example name, email and message" },
    extraTerms: [
      "When a workflow sends data to another address (a webhook), you choose that destination and are responsible for it.",
      "Do not use forms to collect passwords, payment card numbers, government ID numbers or health information.",
    ],
  },
};

const Missing = ({ what }: { what: string }) => (
  <mark className="bg-warn-soft text-warn px-1 rounded">[{what} not set]</mark>
);

function Who() {
  const b = businessDetails();
  return (
    <>
      {b.name ?? <Missing what="Business name" />}
      {b.registration ? ` (registration ${b.registration})` : ""}, {b.address ?? <Missing what="Business address" />}
    </>
  );
}

function Contact() {
  const b = businessDetails();
  return b.email ? <a href={`mailto:${b.email}`} className="underline underline-offset-2">{b.email}</a> : <Missing what="Contact email" />;
}

const H = ({ children }: { children: ReactNode }) => <h2 className="text-lg font-semibold mt-10 mb-3">{children}</h2>;
const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc pl-5 space-y-1.5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
);

const PROCESSORS: [string, string][] = [
  ["Vercel Inc. (United States)", "hosts the application"],
  ["Neon, Inc. (database hosted in Frankfurt, Germany)", "stores the database"],
  ["Google LLC (Gmail, United States) or Resend (United States), depending on how the server is set up", "delivers the emails the service sends"],
];

function Privacy({ p }: { p: ProductFacts }) {
  const b = businessDetails();
  return (
    <>
      <p>
        This policy explains what personal data {p.name} collects, why, and your rights. {p.name} {p.what}. It is run by <Who />, referred to here as &ldquo;we&rdquo;.
        Questions or requests: <Contact />.
      </p>
      <H>What we collect about account users</H>
      <List items={[
        "Your name, email address, business name and a scrambled (hashed) version of your password. We never store your password itself.",
        ...p.accountData.map((d) => d.charAt(0).toUpperCase() + d.slice(1) + "."),
        "Security records: sign-in attempts, the time and type of important account actions, and a one-way hash of your internet (IP) address when we limit repeated requests. We use these to protect accounts and investigate abuse.",
        "When you accepted our terms, and which version.",
      ]} />
      <p className="mt-3">We do not use advertising or analytics trackers, and we do not sell personal data.</p>
      {p.endUsers && (
        <>
          <H>Data about {p.endUsers.who}</H>
          <p>
            When you use {p.name}, we also hold data about {p.endUsers.who}: {p.endUsers.data}. For this data, you (our customer) decide why it is collected and we process it on your behalf and only on your instructions. You must have a lawful reason to collect it and must tell those people about it. If one of them contacts us, we will pass the request to you.
          </p>
        </>
      )}
      <H>Why we use it</H>
      <List items={[
        "To provide the service you signed up for (our contract with you).",
        "To keep accounts and the service secure, and to prevent abuse (our legitimate interest in running a safe service).",
        "To send service emails such as password resets, invitations, alerts and reminders you set up. We do not send marketing emails without your separate consent.",
        "To meet legal obligations that apply to us.",
      ]} />
      <H>Who we share it with</H>
      <p>Only with service providers that help us run {p.name}, under agreements that limit their use of the data:</p>
      <List items={[...PROCESSORS, ...(p.extraProcessors ?? [])].map(([n, w]) => <>{n}: {w}.</>)} />
      <p className="mt-3">We do not take payments and have no payment provider. We may disclose data if the law requires it.</p>
      <H>International transfers</H>
      <p>Some providers above are outside {b.country}. We use providers that protect data with contractual safeguards, and we transfer only what is needed to run the service.</p>
      <H>How long we keep it</H>
      <List items={[
        "Account and workspace data: while your account is open. When you ask us to close it, we delete it within 30 days, except records we must keep by law.",
        "Sign-in attempts, rate-limit records and expired sessions: deleted automatically after 30 days at most. Security event records: 12 months.",
        "Password-reset and invitation links expire after 1 hour and 7 days respectively.",
      ]} />
      <H>Your rights</H>
      <p>
        You can ask to see, correct, export or delete your personal data, object to or restrict how we use it, and withdraw consent where we rely on it. Email <Contact /> and we will reply within 30 days. You can also complain to your data protection authority; in Uganda that is the Personal Data Protection Office.
      </p>
      <H>Security</H>
      <p>Connections are encrypted (HTTPS). Passwords are hashed with scrypt. Sign-in sessions are random tokens stored only as hashes. Access to each workspace is limited to its members. No system is perfectly secure; if a breach affects your data we will tell you and the authorities as the law requires.</p>
      <H>Children</H>
      <p>{p.name} is for businesses and is not meant for anyone under 18.</p>
      <H>Changes</H>
      <p>We will post changes here and, if they are significant, email account owners before they take effect.</p>
      <p className="mt-6 text-sm text-ink-2">See also the <Link href="/cookies" className="underline underline-offset-2">cookie policy</Link>.</p>
    </>
  );
}

function Terms({ p }: { p: ProductFacts }) {
  const b = businessDetails();
  return (
    <>
      <p>These terms are an agreement between you (the person or business creating an account) and <Who /> (&ldquo;we&rdquo;) for the use of {p.name}, a service that {p.what}. By creating an account you accept them.</p>
      <H>Your account</H>
      <List items={[
        "You must be at least 18 and able to agree to these terms for your business.",
        "Keep your password secret. You are responsible for what happens under your account and for the people you invite to your workspace.",
        "Tell us straight away at the contact address below if you think your account has been misused.",
      ]} />
      <H>Free, open-source software</H>
      <List items={[
        "The hosted service is free to use and there is nothing to pay. We do not take payments.",
        "The source code is published under the MIT licence, so you can run your own copy. The licence covers the code, not the data you store with us.",
        "The hosted service has fair-use limits and is provided as it is, with no promise of availability. You can export your data at any time by asking us.",
      ]} />
      <H>Acceptable use</H>
      <p>You must not use {p.name} to break the law, send spam, collect data without a lawful basis, harass anyone, infringe others' rights, upload malware, test or attack our systems or anyone else's without permission, or overload the service. We may suspend accounts that do.</p>
      {p.extraTerms && (
        <>
          <H>About {p.name} specifically</H>
          <List items={p.extraTerms} />
        </>
      )}
      <H>Your data</H>
      <p>You own the content you put into {p.name}. You give us permission to store and process it only to provide the service. Where you enter personal data about other people, you confirm you are allowed to, and our <Link href="/privacy" className="underline underline-offset-2">privacy policy</Link> explains how we handle it on your behalf. You can export your data, or ask us to delete it, at any time.</p>
      <H>Availability and changes</H>
      <p>We work to keep {p.name} available and secure but do not promise it will be uninterrupted or error-free. We may improve or change features, and we will try to give notice before removing something important.</p>
      <H>Liability</H>
      <p>To the extent the law allows, the service is provided &ldquo;as is&rdquo;, we are not liable for indirect losses such as lost profits or data, and our total liability for any claim is limited to the amount you paid us in the 12 months before it. Nothing in these terms limits liability that cannot be limited by law, or your rights as a consumer where consumer law applies.</p>
      <H>Ending the agreement</H>
      <p>You can stop using {p.name} and ask us to close your account at any time. We may end or suspend the service for serious or repeated breaches of these terms, or with 30 days&apos; notice for any other reason; if we close the service we will give you time to export your data.</p>
      <H>Law and disputes</H>
      <p>These terms are governed by the laws of {b.country}. We will first try to resolve any dispute by talking to you. If that fails, the courts of {b.country} will decide, unless the law where you live gives you the right to use your local courts.</p>
      <H>Contact</H>
      <p><Who />. Email: <Contact />.</p>
    </>
  );
}

function Cookies({ p, product }: { p: ProductFacts; product: string }) {
  const rows: [string, string, string][] = [
    [`${product}_session`, "Keeps you signed in. Contains a random code, not your details.", "30 days, or until you log out"],
    [`${product}_org`, "Remembers which workspace you were viewing if you belong to more than one.", "30 days, or until you log out"],
  ];
  if (product === "supportpilot") rows.push(["sp_visitor (browser storage, inside the chat window)", "A random code so a website visitor's chat can continue. Created only when the visitor sends a message.", "Until the visitor clears their browser data"]);
  return (
    <>
      <p>{p.name} uses only the cookies and browser storage it needs to work. We use no advertising, analytics or tracking cookies, and we load no third-party scripts that set them.</p>
      <div className="overflow-x-auto mt-6">
        <table className="w-full text-sm border border-line">
          <caption className="sr-only">Cookies used by {p.name}</caption>
          <thead className="bg-paper text-left"><tr><th scope="col" className="p-2.5">Name</th><th scope="col" className="p-2.5">Purpose</th><th scope="col" className="p-2.5">How long</th></tr></thead>
          <tbody>{rows.map(([n, w, d]) => <tr key={n} className="border-t border-line"><td className="p-2.5 font-mono text-xs">{n}</td><td className="p-2.5">{w}</td><td className="p-2.5">{d}</td></tr>)}</tbody>
        </table>
      </div>
      <H>Do we ask for consent?</H>
      <p>No consent banner is shown because every cookie above is strictly necessary to provide a service you asked for (signing in, or continuing a chat you started). If we ever add analytics or other optional cookies, we will ask for your consent first and update this page.</p>
      <H>Controlling cookies</H>
      <p>You can delete or block cookies in your browser settings. If you block the session cookie you will not be able to sign in.</p>
    </>
  );
}

const TITLES: Record<LegalKind, string> = { privacy: "Privacy policy", terms: "Terms of service", cookies: "Cookie policy" };

export function legalTitle(kind: LegalKind) {
  return TITLES[kind];
}

/** A complete legal page for one product. */
export function LegalPage({ product, kind }: { product: string; kind: LegalKind }) {
  const p = PRODUCTS[product];
  return (
    <main id="main" className="flex-1 max-w-3xl w-full mx-auto px-6 py-12 text-[15px] leading-relaxed text-ink">
      <p className="text-sm"><Link href="/" className="text-brand underline underline-offset-2">← {p.name} home</Link></p>
      <h1 className="text-3xl font-semibold tracking-tight mt-6">{TITLES[kind]}</h1>
      <p className="text-sm text-ink-2 mt-2">Last updated {LEGAL_UPDATED}</p>
      <div className="mt-8">
        {kind === "privacy" && <Privacy p={p} />}
        {kind === "terms" && <Terms p={p} />}
        {kind === "cookies" && <Cookies p={p} product={product} />}
      </div>
      <LegalFooter />
    </main>
  );
}

/** Business details and links to every legal page. Used in the marketing, auth and legal footers. */
export function LegalFooter({ className = "" }: { className?: string }) {
  const b = businessDetails();
  return (
    <div className={`mt-12 pt-6 border-t border-line text-xs text-ink-2 ${className}`}>
      <nav aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-1">
        {LEGAL_LINKS.map(([k, label]) => <Link key={k} href={`/${k}`} className="underline underline-offset-2 hover:text-ink">{label}</Link>)}
      </nav>
      <p className="mt-2">
        © {new Date().getFullYear()} {b.name ?? <Missing what="Business name" />}
        {b.address && <> · {b.address}</>}
        {b.email && <> · <a href={`mailto:${b.email}`} className="underline underline-offset-2">{b.email}</a></>}
      </p>
    </div>
  );
}
