import { MarketingPage } from "@startups/ui/marketing";
import { ICON, NAME } from "@/lib/brand";

export default function Home() {
  return (
    <MarketingPage
      name={NAME}
      icon={ICON}
      eyebrow="Invoicing for freelancers, consultants and small firms"
      headline="Send the invoice. Get paid. Know what you earned."
      sub="Create a professional invoice in a minute, send it by email, and let InvoiceFlow remind late payers for you. Record payments and expenses to see your real profit."
      preview={
        <div className="p-5 text-sm">
          <div className="flex justify-between"><div><p className="font-semibold">Sample Studio</p><p className="text-xs text-ink-3">Billed to: Acme Ltd</p></div><div className="text-right"><p className="font-semibold">Invoice</p><p className="num text-xs text-ink-3">INV-0042</p></div></div>
          <div className="mt-4 divide-y divide-line border-y border-line">
            <div className="flex justify-between py-2"><span>Logo design</span><span className="num">$450.00</span></div>
            <div className="flex justify-between py-2"><span>Brand guidelines</span><span className="num">$300.00</span></div>
          </div>
          <div className="flex justify-between mt-3 font-semibold"><span>Balance due</span><span className="num">$750.00</span></div>
          <p className="mt-4 text-xs rounded-md bg-down-soft text-down px-3 py-2">Overdue 6 days · reminder sent automatically</p>
        </div>
      }
      problems={[
        ["Invoices in Word take too long", "Copying old invoices, fixing totals and exporting PDFs eats your evening."],
        ["Chasing payments is awkward", "Nobody likes writing “just following up” emails."],
        ["You don't know your profit", "Money in and money out live in different places."],
      ]}
      featuresTitle="Everything between doing the work and getting paid"
      features={[
        ["Professional invoices", "Your details, line items, tax and any currency. Clients get a link to view and print."],
        ["Automatic reminders", "Overdue clients get a polite email every 7 days, up to three times."],
        ["Payments and part-payments", "Record what arrived; balances and statuses update themselves."],
        ["Duplicate for repeat work", "Copy last month's invoice for retainers in one click."],
        ["Expenses", "Track costs by category so your profit figure is real."],
        ["Dashboard", "What's owed, what's overdue and what you earned this month."],
      ]}
      faq={[
        ["Can clients pay online through InvoiceFlow?", "Not yet. Your invoice shows how to pay you (bank, mobile money or your own payment link), and you record payments when they arrive."],
        ["Can I invoice in different currencies?", "Yes, choose a currency per invoice. The dashboard shows other currencies in their own rows."],
        ["Can I get a PDF?", "Yes. Open any invoice and use Print, then Save as PDF."],
        ["Is there a contract?", "No. Pay monthly and cancel anytime."],
      ]}
    />
  );
}
