# Derza open-source apps

Six small business web apps on one shared platform, released as open source under the [MIT licence](LICENSE). Each is its own Next.js app in `apps/` that you can run or deploy on its own. Use them, change them, host them yourself.

The hosted copies run free on a small fair-use basis; there is nothing to pay and no payment code in this repository. Run your own copy if you want more room. See [CONTRIBUTING.md](CONTRIBUTING.md) to help, and [SECURITY.md](SECURITY.md) to report a vulnerability.

| App | Port | What it does | Cron endpoint |
|---|---|---|---|
| `apps/sitecare` | 3100 | Website uptime, SSL and domain monitoring with branded client reports (emailed monthly), for agencies | `/api/cron/checks` every 5 min, `/api/cron/reports` daily |
| `apps/supportpilot` | 3101 | AI support chat widget that answers only from your knowledge base, with lead capture and human handover | none |
| `apps/bookflow` | 3102 | Booking page with services, opening hours, deposits (recorded manually) and reminders | `/api/cron/reminders` daily (hourly on Vercel Pro) |
| `apps/stockpilot` | 3103 | Inventory and sales for shops: stock movements, oversell protection, profit, low-stock list, CSV export | none |
| `apps/invoiceflow` | 3104 | Invoices with tax and currency, client links, payments, overdue reminders, expenses and profit | `/api/cron/reminders` daily |
| `apps/flowdesk` | 3105 | Simple automations: form or webhook in, then email, signed webhook and task steps, with run history | none |

```
packages/
  platform/   database adapter (Postgres or embedded PGlite), auth and sessions, roles, audit log, email outbox, cron auth
  ui/         shared components, theme, marketing page
scripts/new_app.py       scaffolds a new product on the platform (runs add_accounts.py too)
scripts/add_accounts.py  adds password reset, team invites and workspace switching to an app
scripts/check_tables.py  fails if two apps define the same table (they share one database)
scripts/gen_secrets.py   prints fresh CRON_SECRET and IP_HASH_SALT values
docs/PRODUCT-ROADMAP.md
```

## Run locally

```powershell
npm install
npm run dev:invoiceflow
```

No database install is needed: without `DATABASE_URL` each app uses PGlite, a real PostgreSQL engine embedded in the process, stored in `apps/<app>/.data/`. Each app has a `.env.example`; copy it to `.env.local`. Each app's `TESTING.md` holds a local-only test login. In development, emails that aren't sent are printed in the server log, so reset and invite links can be followed locally.

## Deploy

Follow [docs/DEPLOY.md](docs/DEPLOY.md). It uses one free Neon Postgres database and one Vercel project per app, but any Postgres and any host that runs Next.js will do. Before you run a public copy, read [docs/SECURITY-AND-LEGAL-REPORT.md](docs/SECURITY-AND-LEGAL-REPORT.md): the legal pages are drafts, set your own business details in the `LEGAL_*` variables, and have a lawyer in your country review them.

## What every product gets from the platform

- Email/password auth: scrypt hashing, hashed DB-stored session tokens, httpOnly cookies, login throttling (8 failures / 15 min).
- Password reset by email: one-hour single-use links, same answer whether or not the account exists, signs out every other device.
- Teams: owners and admins invite people by email (7-day links, shown on screen too when email isn't set up), change roles and remove members; people in several workspaces can switch between them.
- Multi-tenant organisations with owner/admin/member roles. Every product table carries `org_id`, and every query filters by it.
- Versioned migrations recorded in `schema_migrations`, applied once under an advisory lock. Never edit a shipped migration; add a new one.
- Parameterised SQL only, zod validation on every input, audit log for sensitive actions.
- Email outbox: every email is recorded. It is sent by SMTP (`SMTP_USER`/`SMTP_PASS`, for example Gmail) or Resend; with neither set it is recorded but **not sent**, and the apps say so.
- These apps take no payments of their own. Payments recorded inside BookFlow, InvoiceFlow and StockPilot are notes the user keeps after checking that the money arrived; they are not proof of settlement.
- Fair-use caps per workspace (workflows, assistants, sites) set in each app's `src/lib/plans.ts`; change them on your own copy.
