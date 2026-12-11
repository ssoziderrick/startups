# Contributing

Thanks for helping. These are small apps and we want to keep them simple.

## Set up

```
npm install
npm run dev:invoiceflow     # or dev:sitecare, dev:bookflow, dev:stockpilot, dev:supportpilot, dev:flowdesk
```

Without `DATABASE_URL` the apps use an embedded Postgres (PGlite), so you need no database install. See the README for ports and env files.

## Before you open a pull request

- Run `npx next typegen` and `npx tsc --noEmit` inside the app you changed, and `npx next lint` or the project's ESLint command.
- Build it: `npm run build -w <app>`.
- Keep SQL parameterised (`$1`, `$2`), validate input with zod, and filter every product query by `org_id`.
- Never edit a shipped migration; add a new one. `python scripts/check_tables.py` must pass.
- Do not add trackers, analytics or third-party scripts. The cookie policy says there are none.
- Never commit secrets. `.env*` files are git-ignored; keep it that way.

## What helps most

Bug reports with steps to reproduce, accessibility fixes, translations of the interface, tests, and clearer docs. For a larger feature, open an issue first so we can agree on the shape.

By contributing you agree your work is released under the MIT licence in [LICENSE](LICENSE).
