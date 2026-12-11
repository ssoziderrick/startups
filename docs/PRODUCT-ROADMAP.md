# Product roadmap: all six products

Status on 11 Dec 2026: **all six MVPs are built, type-checked, linted, production-built and tested by hand in a browser on this machine.** None has been deployed, none takes payment yet, and none has a customer.

| # | Product | Score | Price hypothesis (USD/month) | First buyers to approach |
|---|---|---|---|---|
| 1 | SiteCare | 83 | 19 / 49 / 99 | Small web agencies and freelancers who maintain client sites |
| 2 | SupportPilot | 73 | 29 / 99 / 249 | The same agencies (resell to their clients), online shops |
| 3 | BookFlow | 63 | 12 / 29 / 59 | Salons, barbers, clinics, tutors, photographers |
| 4 | StockPilot | 61 | 15 / 35 / 79 | Small retail shops, pharmacies, hardware and phone shops |
| 5 | InvoiceFlow | 59 | 9 / 19 / 39 | Freelancers and consultants billing international clients |
| 6 | FlowDesk | 56 | 19 / 49 / 99 | Small service businesses with web enquiry forms |

Prices are hypotheses to test with the first customers, not validated.

## Verified locally, per product

- **SiteCare:** signup, tenant isolation, adding sites with SSRF blocking, live HTTP/SSL/domain checks, incidents, maintenance log, branded client report, cron authentication.
- **SupportPilot:** assistants, knowledge base with full-text retrieval, embeddable widget (iframe allowed only on `/embed`), fallback answers without AI, handover and lead capture, conversation history, visitor isolation, reply caps.
- **BookFlow:** services, opening hours, time-zone-correct slots, notice and buffer times, double-booking protection under a lock, confirm/cancel/complete/no-show, manual deposit status, customer cancel link, invalid input returns 400, reminder cron rejects calls without the secret.
- **StockPilot:** products, opening stock, stock in/out/count, oversell refused, sales with correct totals and profit, void restores stock, reorder list, reports, CSV export (formula-injection safe).
- **InvoiceFlow:** settings, clients, invoices with per-line tax, sequential numbers under a lock, edit only while draft, due-date validation, client link (drafts not public), part and full payments with overpayment refused, overdue detection, reminders, duplicate, expenses, profit dashboard, cron with and without the secret.
- **FlowDesk:** form and webhook triggers, form validation and honeypot, email/task/webhook steps with `{{field}}` templates, step conditions, private-address and IP webhook targets blocked, payload size and JSON checks, paused workflows refuse runs, retry and test runs, tasks.

## Not yet done or not yet tested (applies to all products unless noted)

1. **Payments.** Blocked on choosing a merchant of record that accepts Uganda-based sellers (Paddle, Lemon Squeezy, Creem or Dodo; see the Phase One report). Checkout buttons are disabled until then.
2. **Real email delivery.** Code is written for Resend but untested without an API key; every email is currently recorded only.
3. **SupportPilot's Claude answers.** Written against the Anthropic SDK but not run, because there is no API key on this machine. Without a key it shows the best-matching article instead.
4. **FlowDesk outgoing webhook delivery** to a real public endpoint, and the signature check on the receiving side.
5. **Deployment** to Vercel and Supabase, and the external scheduler for SiteCare's checks. Configs and a checklist are ready in `DEPLOY.md`.
6. **Known limits:** FlowDesk runs steps inside the request (fine at MVP volume; move to a queue later); BookFlow reminders run daily on Vercel's free plan; members do the day-to-day work, while business settings, team management and the main deletions need an owner or admin (finer permissions later).

## Added on 11 Dec 2026 (all apps, tested locally)

- **Password reset** by email, tested end to end in InvoiceFlow: unknown emails get the same answer, mismatched passwords are refused, the old password stops working, the link can't be reused.
- **Team invites, roles and removal**, tested in InvoiceFlow: invite, accept as a new person, member sees no admin controls, owner promotes and removes, used links are refused.
- **Workspace switching** for people who belong to several teams, tested in InvoiceFlow: a person with their own workspace accepts an invite while signed in, switches both ways, and as a member cannot change the other business's settings.
- **Versioned migrations**: existing local databases upgraded without data loss (StockPilot, SiteCare).
- **InvoiceFlow**: tables renamed (`invoice_clients`, `invoice_payments`, `invoice_expenses`) so all apps can share one database; dashboard shows other currencies separately instead of hiding them.
- **StockPilot**: shop time zone setting (times and "today" follow it); only owners and admins can change currency and time zone.
- **SiteCare**: edit client contact; monthly report emails (opt-in per client) via a daily cron that sends once per month; "Email report now" button.

## Order of work from here

1. Deploy and smoke-test each app (see `DEPLOY.md`).
2. Add a Resend key and a sending domain so emails are delivered.
3. Have a lawyer review the legal pages for your country.
4. Welcome contributions: see `CONTRIBUTING.md`.
