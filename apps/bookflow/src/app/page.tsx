import { MarketingPage } from "@startups/ui/marketing";
import { ICON, NAME } from "@/lib/brand";

const SLOTS = ["09:00", "09:30", "10:00", "11:30", "13:00", "14:30", "15:00", "16:00"];

export default function Home() {
  return (
    <MarketingPage
      name={NAME}
      icon={ICON}
      eyebrow="Booking for salons, clinics, tutors and studios"
      headline="Let clients book themselves, with your deposit instructions up front."
      sub="Share one link. Clients pick a service and a free time in your time zone, and you confirm with one tap. Ask for a deposit to protect your time."
      preview={
        <div className="p-5">
          <p className="text-xs text-ink-3">Sample booking page</p>
          <p className="font-semibold mt-1">Glow Beauty Studio</p>
          <div className="mt-4 rounded-lg border border-brand ring-2 ring-brand/20 px-4 py-3">
            <div className="flex justify-between text-sm"><span className="font-medium">Braids (medium)</span><span className="num">UGX 120,000</span></div>
            <p className="text-xs text-ink-3">180 min · UGX 30,000 deposit</p>
          </div>
          <p className="text-sm font-medium mt-5 mb-2">Thu 18 Dec</p>
          <div className="grid grid-cols-4 gap-2">
            {SLOTS.map((t, i) => (
              <span key={t} className={`rounded-md border py-1.5 text-center text-sm num ${i === 2 ? "bg-brand text-white border-brand" : "border-line"}`}>{t}</span>
            ))}
          </div>
        </div>
      }
      problems={[
        ["Booking by chat eats your day", "Back-and-forth messages to find a time, then the client forgets to come."],
        ["No-shows cost real money", "An empty chair you held for someone is income you don't get back."],
        ["Double bookings", "Paper diaries and memory make mistakes when you're busy."],
      ]}
      featuresTitle="Everything a small service business needs to take bookings"
      features={[
        ["Your own booking link", "Put it in your WhatsApp status, Instagram bio or website."],
        ["Real free times only", "Opening hours, breaks, notice period and gaps between clients are respected."],
        ["Deposits", "Set a deposit per service. Clients see your payment instructions; you mark it received."],
        ["Confirm or auto-confirm", "Approve each request, or let bookings confirm themselves."],
        ["Email confirmations and reminders", "Clients get a confirmation and a reminder the day before."],
        ["Customer history", "See who books often and who doesn't show up."],
      ]}
      faq={[
        ["Can clients pay the deposit online?", "Not yet. Today clients see your own payment instructions (mobile money or bank) and you mark the deposit as received. Online payment is planned."],
        ["Does it work in my time zone?", "Yes. Set your time zone once; your opening hours and every booking follow it."],
        ["Do clients need an account?", "No. They book with their name and email, and get a link to view or cancel."],
        ["Can I stop double bookings?", "Yes. A time is only offered while it's free, and it's checked again at the moment of booking."],
      ]}
    />
  );
}
