import { MarketingPage } from "@startups/ui/marketing";
import { ICON, NAME } from "@/lib/brand";

export default function Home() {
  return (
    <MarketingPage
      name={NAME}
      icon={ICON}
      eyebrow="Automation for small teams, without the complexity"
      headline="When something comes in, the right things happen."
      sub="A form is filled in or another app sends data, and FlowDesk emails the right people, creates a follow-up task and passes the data on to your other tools. Every run is logged, so you can see what happened to each one."
      preview={
        <div className="p-5 text-sm space-y-2">
          <p className="text-xs text-ink-3">Sample workflow</p>
          {["Website quote form is submitted", "Email the sales inbox with the details", "Send the customer a confirmation", "Create task: call back within 1 day"].map((t, i) => (
            <div key={t} className={`rounded-md border px-3 py-2 ${i === 0 ? "border-brand bg-brand-soft text-brand-ink" : "border-line"}`}>{i === 0 ? "When: " : `${i}. `}{t}</div>
          ))}
          <p className="text-xs text-up">✓ Run #128 succeeded in 1.2s</p>
        </div>
      }
      problems={[
        ["Leads sit in an inbox", "Web enquiries arrive, nobody owns them, and the customer goes elsewhere."],
        ["Copy-paste between tools", "Someone retypes the same details into email, a sheet and a task list."],
        ["Big automation tools are a lot", "Powerful, but priced and designed for teams with an operations person."],
      ]}
      featuresTitle="Small, dependable automations"
      features={[
        ["Hosted forms", "Build a form in a minute; share the link or embed it on your website."],
        ["Incoming webhooks", "Any app or script that can POST JSON can start a workflow."],
        ["Emails with your data", "Use {{fields}} in the recipient, subject and message, including a reply to the sender."],
        ["Signed outgoing webhooks", "Pass data on to your other systems, signed so they can verify it came from you."],
        ["Tasks", "Turn submissions into follow-ups your team can tick off, with due dates."],
        ["Run history", "See exactly what each run received and what every step did, and re-run it."],
      ]}
      faq={[
        ["Do I need to code?", "No. Forms, emails and tasks are all set up in the browser. Webhooks are there when you want to connect other apps."],
        ["What happens if a step fails?", "The run is marked failed, the other steps still run, and you can see why and run it again with one click."],
        ["Is there spam protection on forms?", "Yes: a hidden honeypot field and an hourly limit per workflow."],
        ["Is there a contract?", "No. Pay monthly and cancel anytime."],
      ]}
    />
  );
}
