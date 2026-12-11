import { MarketingPage } from "@startups/ui/marketing";
import { ICON, NAME } from "@/lib/brand";

const SAMPLE: [string, string][] = [
  ["visitor", "Do you deliver on Sundays?"],
  ["assistant", "Yes, we deliver on Sundays between 10am and 4pm within the city. Orders need to be placed by 8pm on Saturday."],
  ["visitor", "Can I pay by mobile money?"],
  ["assistant", "I couldn't find that in our help articles. Would you like to leave your email so someone from the team can answer you directly?"],
];

export default function Home() {
  return (
    <MarketingPage
      name={NAME}
      icon={ICON}
      eyebrow="AI customer support for small businesses and agencies"
      headline="An assistant that answers from the help articles you've approved."
      sub="Answer customer questions around the clock from your own help articles. When it doesn't know, it says so and hands the visitor to a human, with their email."
      preview={
        <div>
          <div className="px-4 py-3 bg-brand text-white text-sm font-semibold">Acme Bakery · sample conversation</div>
          <div className="p-4 space-y-2.5 bg-paper">
            {SAMPLE.map(([r, t], i) => (
              <div key={i} className={r === "visitor" ? "text-right" : ""}>
                <p className={`inline-block max-w-[85%] text-left rounded-2xl px-3.5 py-2 text-sm ${r === "visitor" ? "bg-brand text-white" : "bg-white border border-line"}`}>{t}</p>
              </div>
            ))}
          </div>
        </div>
      }
      problems={[
        ["Questions arrive after hours", "Customers ask the same ten questions at night and on weekends, and leave when nobody answers."],
        ["Generic chatbots make things up", "A bot that invents a price or a refund policy costs you more than it saves."],
        ["Per-resolution pricing surprises", "Usage-billed AI tools can double your bill in a busy month."],
      ]}
      featuresTitle="Grounded answers, honest handover"
      features={[
        ["Your knowledge base only", "The assistant is instructed to answer from the articles you write."],
        ["Says “I don't know”", "When articles don't cover a question, it offers a human instead of guessing."],
        ["Lead capture", "Visitors leave their name and email; you get the question by email."],
        ["One line to install", "Paste a script tag on WordPress, Webflow, Shopify, Wix or any site."],
        ["Learn what to write next", "Unanswered questions are flagged so your help content keeps improving."],
        ["White-label for agencies", "Run one assistant per client site, in each client's colours, from one account."],
      ]}
      faq={[
        ["Can it make up answers?", "It is instructed to answer only from your articles and to say when they don't cover a question. Review conversations regularly; no AI is perfect, which is why every chat offers a human."],
        ["Which AI model does it use?", "Anthropic's Claude, called from our servers. The AI provider's API key stays on our servers and never reaches the browser."],
        ["What happens when I hit my limit?", "The assistant stops answering and offers to collect the visitor's email. You never get a surprise bill."],
        ["Do I need a developer?", "No. Add help articles in plain language and paste one line of code into your website."],
      ]}
    />
  );
}
