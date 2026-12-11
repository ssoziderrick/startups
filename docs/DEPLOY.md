# Deploying all six apps

A checklist for putting everything online in one session. **None of these steps has been run yet.** Nothing here has been tested against real Vercel, Supabase or Resend accounts, so expect to fix small things on the day.

## 1. Accounts you need (create them yourself)

| Service | What for | Cost to start |
|---|---|---|
| GitHub | Code | Free |
| Neon | One separate free Postgres database per app (six projects, Frankfurt). Supabase's free tier allows only 2 projects, so it can't hold six. | Free tier |
| Vercel | Hosting: one Vercel project per app, all from the same repository | Free (Hobby) to start |
| Gmail app password (or Resend) | Sending email (alerts, invoices, reminders, password resets, invites). Gmail SMTP is free, about 500 emails a day, no domain needed. Resend needs a verified domain. | Free |
| A domain | Needed by Resend to send email, and for nice app addresses | About $10–15/year |
| cron-job.org | SiteCare's 5-minute checks (Vercel Hobby cron runs only once a day) | Free |
| Google AI Studio (or Anthropic Console) | SupportPilot's AI answers: `GEMINI_API_KEY` is free within Google's limits; `ANTHROPIC_API_KEY` is pay as you go | Free / pay as you go |

The apps take no payments, so no payment provider is needed.

## 2. Databases (done)

Six Neon projects exist in the Neon account, one per app (`sitecare`, `supportpilot`, `bookflow`, `stockpilot`, `invoiceflow`, `flowdesk`), all in AWS Frankfurt. Each app has its own database, so a problem in one cannot touch another's data, and each is a separate free-tier project.

- `DATABASE_URL` for each app is the **pooled** connection string from Neon (Connect → Connection pooling on), in the form `postgresql://neondb_owner:...@ep-...-pooler....neon.tech/neondb?sslmode=require`. Drop Neon's extra `&channel_binding=require` part.
- For local testing the strings are in each app's git-ignored `apps/<app>/.env.local`. For deployment, paste each into that app's Vercel project settings, marked Sensitive. Never commit them.
- Each app creates its own tables on its first request and turns on row-level security. Tested on all six: 15 to 18 tables each, all locked down; sign-up writes worked under that lock.
- Neon's free tier suspends idle databases and wakes them in about a second, which makes the first request after a quiet period slow. It has no point-in-time backups on the free plan; see the report's residual risks.

## 3. Secrets

Run `python scripts/gen_secrets.py` and keep the output somewhere safe (a password manager). Never commit it. Every app needs its own `IP_HASH_SALT`; SiteCare, BookFlow and InvoiceFlow also need `CRON_SECRET`.

## 4. One Vercel project per app

For each app: Vercel → Add New → Project → import `<your-account>/<repo>` → set **Root Directory** to `apps/<app>` → framework Next.js (auto-detected) → add the environment variables below → Deploy.

| App | Root directory | Environment variables |
|---|---|---|
| SiteCare | `apps/sitecare` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `CRON_SECRET`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |
| SupportPilot | `apps/supportpilot` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`), `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |
| BookFlow | `apps/bookflow` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `CRON_SECRET`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |
| StockPilot | `apps/stockpilot` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |
| InvoiceFlow | `apps/invoiceflow` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `CRON_SECRET`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |
| FlowDesk | `apps/flowdesk` | `DATABASE_URL`, `APP_URL`, `IP_HASH_SALT`, `SMTP_USER`, `SMTP_PASS` (or `RESEND_API_KEY`, `EMAIL_FROM`) |

- `APP_URL` is the app's public address, for example `https://invoiceflow.yourdomain.com`, without a trailing slash. **It is required in production**: password-reset and invite links refuse to build without it, so an attacker can't point them at another site.
- Email by Gmail: set `SMTP_USER` to the Gmail address and `SMTP_PASS` to a Google **app password** (needs 2-step verification on; never the normal password). Gmail sends from that address. Optional `EMAIL_FROM` sets a display name, for example `InvoiceFlow <you@gmail.com>`. With Resend instead, `EMAIL_FROM` must use a domain verified in Resend.
- SupportPilot on Gemini's free tier: Google may use submitted content to improve its products, so keep confidential information out of help articles and chats. The privacy policy says so.
- After the first deploy, set `APP_URL`, then redeploy once.
- **Legal details (all six apps):** `LEGAL_BUSINESS_NAME`, `LEGAL_BUSINESS_ADDRESS`, `LEGAL_CONTACT_EMAIL`, optionally `LEGAL_REGISTRATION_NUMBER`, and `LEGAL_COUNTRY` (default Uganda). They appear on the privacy policy, terms and footers. **Do not go live while any page still shows an orange "[… not set]" marker.**
- The apps refuse to run in production without `DATABASE_URL` and `IP_HASH_SALT`; a 500 error right after deploy usually means one of them is missing.

## 4b. Before the first public visitor

1. Fill in the legal details above and read each legal page (`/privacy`, `/terms`, `/cookies`) on every app.
2. Have a lawyer review the legal pages (see `docs/SECURITY-AND-LEGAL-REPORT.md`, section "Legal").
3. Register with the Personal Data Protection Office in Uganda (and Kenya's ODPC if you serve people in Kenya).
4. Databases: never put a database URL or password in any `NEXT_PUBLIC_` variable. Row-level security is already switched on by the apps.
5. Vercel: Settings → Environment Variables → mark every secret as "Sensitive"; turn on "Protection" for preview deployments so test copies aren't public.
6. Resend: verify your domain's SPF, DKIM and DMARC records before sending.

## 5. Scheduled jobs

Vercel runs these automatically from each app's `vercel.json`, sending `Authorization: Bearer <CRON_SECRET>`:

| App | Path | When (UTC) |
|---|---|---|
| SiteCare | `/api/cron/reports` | daily 06:00; emails monthly reports on the first run of each month |
| BookFlow | `/api/cron/reminders` | daily 05:00; reminds bookings in the next 24 hours (hourly needs Vercel Pro) |
| InvoiceFlow | `/api/cron/reminders` | daily 07:00 |

Plus one external job for SiteCare's uptime checks:
- cron-job.org → new job → URL `https://<sitecare domain>/api/cron/checks`, every 5 minutes, header `Authorization: Bearer <SiteCare CRON_SECRET>`.

## 6. Smoke test after each deploy (10 minutes per app)

1. Open the home page; sign up with a real email you own.
2. Log out; use "Forgot your password?"; the email must arrive and the link must work.
3. Team → invite a second email you own; accept it in a private window.
4. Do the app's main job once:
   - SiteCare: add a site; it is checked within 5 minutes.
   - SupportPilot: add an article, install the widget on a test page, ask a question.
   - BookFlow: make a booking from the public page.
   - StockPilot: add a product, record a sale.
   - InvoiceFlow: create and send an invoice to yourself.
   - FlowDesk: submit the sample form.
5. Call each cron URL once without the header and confirm it answers 401.

Record what passed and what failed. Only after this should any outreach link to the app.

## 7. Later

- Custom domains per app (Vercel → Domains).
- Payment provider: connect once chosen, then enable checkout buttons.
- Backups: Supabase free tier has none you can restore yourself; upgrade or schedule `pg_dump` before you hold real user data.

## Live deployments (Vercel Hobby, deployed 2026-12-11)

| App | URL |
|---|---|
| SiteCare | https://derza-sitecare.vercel.app |
| SupportPilot | https://derza-supportpilot.vercel.app |
| BookFlow | https://derza-bookflow.vercel.app |
| StockPilot | https://derza-stockpilot.vercel.app |
| InvoiceFlow | https://derza-invoiceflow.vercel.app |
| FlowDesk | https://derza-flowdesk.vercel.app |

Smoke-tested on each: home, privacy, terms, cookies, login and signup return 200; HSTS and X-Frame-Options are present; `/app` with a dummy session cookie redirects (307), which shows the database connection works; cron endpoints reject requests without the secret (401).

Email delivery and SupportPilot AI answers work only once the keys above are set in each Vercel project.
