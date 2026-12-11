import { MarketingPage } from "@startups/ui/marketing";
import { ICON, NAME } from "@/lib/brand";

const ROWS: [string, string, string][] = [
  ["Sugar 1kg", "4 bags", "warn"],
  ["Cooking oil 1L", "36 bottles", ""],
  ["Rice 5kg", "0 bags", "down"],
  ["Soap bar", "120 pcs", ""],
];

export default function Home() {
  return (
    <MarketingPage
      name={NAME}
      icon={ICON}
      eyebrow="Stock and sales for shops, pharmacies and wholesalers"
      headline="Know what's on your shelves, what sold, and what to reorder."
      sub="Record sales and deliveries in seconds. StockPilot keeps every count, shows your real profit, and warns you before you run out."
      preview={
        <div className="p-5">
          <p className="text-xs text-ink-3">Sample shop · stock levels</p>
          <ul className="mt-3 divide-y divide-line">
            {ROWS.map(([n, q, tone]) => (
              <li key={n} className="flex justify-between py-2.5 text-sm"><span>{n}</span><span className={`num ${tone === "warn" ? "text-warn font-medium" : tone === "down" ? "text-down font-medium" : ""}`}>{q}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs rounded-md bg-warn-soft text-warn px-3 py-2">2 products need reordering</p>
        </div>
      }
      problems={[
        ["Stock disappears", "Without a record of every delivery and sale, you can't tell loss from mistakes."],
        ["Running out of best sellers", "You find out a product is finished when a customer asks for it."],
        ["Profit is a guess", "Sales go up, but you don't know which items actually make money."],
      ]}
      featuresTitle="Simple enough for the counter, detailed enough for the books"
      features={[
        ["Fast sales entry", "Pick items, quantities and payment method. Stock updates instantly."],
        ["Deliveries and stock counts", "Receive stock with its cost; record counts and losses with a note."],
        ["Low-stock alerts", "Set a reorder level per product and see what to buy next."],
        ["Real profit", "Each sale remembers the cost of what was sold, so your profit reflects what each item cost you."],
        ["Full history", "Every change to stock, with who made it and when."],
        ["Export anytime", "Download products and sales as CSV for your accountant."],
      ]}
      faq={[
        ["Does it work on a phone?", "Yes. It runs in the browser on any phone, tablet or computer."],
        ["Can I sell in my own currency?", "Yes. Choose your currency, such as UGX, KES or USD."],
        ["Is it a full point-of-sale system?", "Not yet. It doesn't print receipts or connect to card readers. It records sales and keeps your stock right."],
        ["Can I get my data out?", "Yes. Export products and sales to CSV at any time."],
      ]}
    />
  );
}
