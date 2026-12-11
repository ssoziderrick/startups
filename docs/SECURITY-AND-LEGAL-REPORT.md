# Security and legal review: all six apps

Date: 11 December 2026. Apps: SiteCare, SupportPilot, BookFlow, StockPilot, InvoiceFlow, FlowDesk.

**Read this first.** I am not a lawyer and this is not legal advice. The legal pages are sensible drafts built from what each app really does. A qualified lawyer in Uganda must review them before you take real customers. Everything marked "tested" below was run on a local copy; nothing has been tested against a real Supabase database, a real email provider, or the live internet, because none of those exist yet.

## 1. What you must do before going live (only you can do these)

1. **Give me your real business details.** Legal business name, registered address, contact email, registration number if any. Set them as `LEGAL_BUSINESS_NAME`, `LEGAL_BUSINESS_ADDRESS`, `LEGAL_CONTACT_EMAIL`, `LEGAL_REGISTRATION_NUMBER` (and `LEGAL_COUNTRY`, default Uganda). Until they are set, every legal page shows an orange "[… not set]" marker on purpose. I did not invent any.
2. **Decide what you promise users.** The terms describe a free service with fair-use limits and no uptime promise. Change them if your plans differ.
3. **Get a lawyer to review** the privacy policy, terms, and cookie policy for each app.
4. **Register with Uganda's Personal Data Protection Office** (Data Protection and Privacy Act 2019). If you serve people in Kenya (Data Protection Act 2019) or Nigeria (NDPA 2023), check their registration rules too.
5. **Open the accounts** needed to deploy (Vercel, Supabase, Resend, a domain). I will not create accounts or enter passwords for you.
6. **If you add payments later,** use a provider whose own page collects card details so card numbers never touch your servers, and ask a lawyer or accountant about VAT and tax registration.

## 2. Legal findings and fixes

| Request | Result |
|---|---|
| Privacy policy | Added to all six apps at `/privacy`. Written per app: what data is held, why, who processes it (Vercel, Neon, Gmail or Resend; Google Gemini or Anthropic for SupportPilot), how long, user rights, complaint route. |
| Terms and conditions | Added at `/terms`. Acceptance is required by a checkbox at sign-up and when accepting a team invite as a new user. The server rejects sign-up without it, and stores the date and version accepted. |
| Cookie policy and consent | Added at `/cookies`. **No cookie banner is needed**: the apps set only strictly necessary cookies (login session, selected workspace). There is no analytics, advertising, tracking pixel or third-party script. If you ever add analytics or ads, a consent banner becomes necessary first. |
| Form consent | A required, unticked consent checkbox now exists on every public form: BookFlow booking, FlowDesk public form, SupportPilot chat lead form. The server also refuses submissions without it (tested). SupportPilot chat shows a notice that the visitor is talking to an AI, with a privacy link. |
| Only collect necessary data | Reviewed every form. Phone, address and similar fields are optional or absent. IP addresses are stored only as salted hashes, for rate limiting. |
| Analytics / tracking | None present. |
| Third-party embeds | None present. Fonts are bundled at build time, not loaded from Google at visit time. The content-security policy blocks any third-party resource. |
| Fake reviews | None existed. No testimonials, logos or ratings anywhere. |
| Unsupported claims | Removed or softened. Examples: "never takes a client offline", "profit is accurate", "nothing silently goes missing", "deposits cut no-shows", and absolute data-handling claims for SupportPilot. Previews are labelled as sample data. |
| Business details | Footer and legal pages read them from the `LEGAL_*` settings (section 1). |
| Image copyright | The apps use no photographs and no third-party images. Logos and icons are our own SVG paths. I replaced the default Next.js favicon with our own icon. Fonts (Geist) are under the SIL Open Font License, which allows commercial use. |
| Applicable laws | See section 3. |

## 3. Other legal risks to flag

- **Data protection law.** Uganda DPPA 2019 (registration, security, breach notification, cross-border transfer limits: your data sits with Vercel and Supabase abroad, so the policies say so and a lawyer should check transfer wording). Kenya and Nigeria if you sell there. **EU/UK GDPR applies if you market to people in the EU or UK**, including a possible need for a local representative.
- **You are a processor for your customers' data.** SiteCare, BookFlow, SupportPilot, FlowDesk and InvoiceFlow hold data about your customers' customers. Larger customers will ask for a data processing agreement. Have a lawyer prepare a template.
- **Electronic Transactions Act 2011 (Uganda)**: online sellers must show identifying business information. Covered once `LEGAL_*` is set.
- **AI risk (SupportPilot).** The assistant can give wrong answers. The terms say customers are responsible for what their assistant says and should review it. The chat tells visitors it is an AI. Do not market it as a replacement for human advice on medical, legal or financial topics.
- **Email law.** Reminder and invoice emails are transactional. Do not send marketing email to people who did not ask. Cold outreach needs its own legal check, because anti-spam rules differ by country.
- **Invoices and tax.** InvoiceFlow and StockPilot produce documents and figures, not tax advice. Your customers remain responsible for VAT/tax compliance. The terms say so.
- **Payments.** Payment status in the apps is a record the user keeps, separate from real settlement. The apps are not payment processors.
- **Trademarks.** I did not search whether the six product names are already trademarked or taken as domain names. Check before spending on branding.

## 4. Accessibility

Checked with the axe-core scanner on the sign-up, login, dashboard, form, settings, team, legal, booking, chat and public-form pages of the apps I could open. All pages tested end with zero violations after fixes. I did not scan every page of every app, and a scanner finds only part of the problems; a manual screen-reader test is still worth doing.

Fixed:
- Low contrast text and status colours (grey text was 3.0:1, now above 4.5:1; warning, success and BookFlow brand colours darkened). SupportPilot's chat and widget pick black or white text based on the customer's brand colour.
- "Skip to content" link, a main landmark on every page including public pages, labelled navigation, one `h1` per page, heading order.
- Labels on the chat lead form, live-region announcements for form messages and booking times, confirmed that every form field has a label and works by keyboard.
- Visible focus rings (already present).

## 5. Security findings and fixes

| Request | Result |
|---|---|
| Authentication | Existing: password hashing (scrypt), sessions stored hashed, httpOnly cookies. New: per-IP and per-email login throttling, sign-up and password-reset throttling, security-event logging. |
| Hash passwords | Already done and checked. Passwords are never stored or logged in plain text. |
| Hide API keys | No secrets in frontend code. No `NEXT_PUBLIC_` variables exist. Keys are read only on the server. |
| Secure the database | All queries are parameterised (checked by reading every query). Every query on customer-owned tables is scoped to the signed-in workspace. New: row-level security is switched on for every table (tested on real Postgres: all tables locked, writes still work), so a database host's own public API could not read the data even if a key leaked. Each app has its own separate Neon database. The apps refuse to start in production without `DATABASE_URL`, and the connection requires SSL. |
| HTTPS | HSTS header in production (two years, subdomains) and `upgrade-insecure-requests`. Vercel serves HTTPS by default. |
| Validate server-side | Every action and API route validates input with zod on the server. |
| XSS | No `dangerouslySetInnerHTML` or `eval`. React escapes output. Tested: an `<img onerror>` and a `<script>` payload submitted through the public FlowDesk form were stored and then displayed as plain text; nothing executed. |
| Logging and monitoring | New `security_events` table and console log for failed/locked logins, throttled resets, rate-limit hits and wrong invite passwords. Nothing watches these for you yet; see section 6. |
| Lock down admin routes | There is no admin panel. Every `/app` page redirects to login without a session (tested, all six). Cron and export routes return 401 without the secret or session (tested). |
| Parameterised queries | Yes (see database). |
| Environment variables | Reviewed all six `.env.example` files: placeholders only, no real values. Production refuses to run without required ones. `scripts/gen_secrets.py` creates strong random values. |
| Rate limiting | New, database-backed so it works on serverless: login, sign-up, password reset, invite acceptance, chat, lead and public forms. Tested: the SupportPilot chat endpoint returns 429 after its hourly limit. The other limits use the same code but I did not hit each one over HTTP. |
| CORS | No cross-origin access is enabled anywhere, so browsers block other websites from calling the APIs. |
| Security headers | CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP, HSTS (production). Tested on all six apps. The FlowDesk form and SupportPilot chat are deliberately embeddable; I found and fixed that they were blocked before. Tested: the form loads inside a page on another origin, and the login page refuses. |
| Session cookies | httpOnly, SameSite=Lax, Secure in production, 30-day expiry. |
| CSRF | Next.js server actions reject requests from another origin. Tested: a forged cross-origin action request was refused. |
| Reset links expire | Yes: single use, expire after one hour, only a hash of the token is stored, and at most 3 requests per account per hour. |
| File uploads | None exist, so nothing to restrict. |
| Verify prices and payments | The apps charge nothing and process no payments, so there is nothing to verify. BookFlow shows deposit instructions only; payment status in BookFlow, InvoiceFlow and StockPilot is a record the business keeps by hand. |
| Disable debug mode | A production build ran and sent only production headers. Tested: in production mode the app refuses to run without a real database instead of falling back to a local file. |
| Vulnerable dependencies | `npm audit`: 0 vulnerabilities. |
| Remove unused packages | Scanned all package files: none unused. |
| Exposed files | `.env`, `.git/config`, `package.json`, source files and the local database directory all return 404 (tested). Only `.env.example` files are tracked in Git. |
| Leaked secrets in Git history | Scanned for API-key patterns, private keys, tokens, database URLs with passwords and committed `.env` files: **none found**. Nothing needs revoking. One note: early test-doc files (`TESTING.md`) contained throwaway demo passwords for local accounts. I removed them from the files; they remain in Git history. They only ever worked on local test databases. |
| Revoke and replace keys | No real keys exist yet, so none were compromised. When you create real ones, generate fresh values and never reuse the local test ones. |

## 6. Remaining risks, in plain words

- **Content-security policy allows inline scripts.** Next.js needs this unless we add per-request nonces. It means the CSP is a weaker second line of defence against XSS. Our output escaping is the first line.
- **Email lockout can be abused.** Someone who knows a customer's email can type wrong passwords to lock them out for a while. The per-IP limit helps, but this is a known tradeoff.
- **No two-factor login.** Add it before storing sensitive customer data at scale.
- **Database SSL checks encryption but not the server's identity.** Upgrade to full certificate verification with Supabase's certificate later.
- **No automated backups or alerts yet.** Turn on Supabase backups (paid plan for point-in-time) and set a reminder to look at `security_events`. Uptime monitoring is not configured.
- **Deferred upgrades:** TypeScript 7, pglite 0.6, postgres 4. They are major version jumps, not security fixes.
- **Not tested at all:** real email delivery (Resend), the SupportPilot AI answers against the real Anthropic API, and the security-event rows under real traffic. Treat these as unverified until the first deploy and a test pass.
- **Local demo accounts** exist in local databases only. They are not in the deployed apps.

## 7. How I tested

- Type-check and lint: clean on all six apps. Production `next build`: all six compile.
- Headers fetched with curl from all six dev servers and from a production-mode InvoiceFlow.
- All four legal pages return 200 on all six apps.
- Consent: signup without the terms box was rejected by the server; booking and public form without consent were rejected; the chat lead endpoint rejected a missing consent.
- Rate limit: 62 chat requests; requests 61 and 62 got 429.
- Forged cross-origin form submission refused; cron/export routes 401; app pages redirect when logged out.
- XSS payload through a public form (see above).
- Embed test from a page on a different port: form shown, login page blocked.
- Existing local databases upgraded to the new migration in place (sign-up with terms acceptance works on a database created before the change).
- axe-core accessibility scans (section 4).
