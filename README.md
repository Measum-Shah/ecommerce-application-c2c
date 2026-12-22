# Chowk (working name)

A marketplace where anyone can sell anything, new or used. Built with MongoDB, Express, React and Node.js.

## Run it

You need Node.js 22.22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 for the shop and http://localhost:5173/seller for the seller dashboard.

## Check it

```bash
npm run typecheck
npm test
npm run build
npx playwright install chromium   # first time only
npm run test:e2e
```

## Where things are

| Path | What it holds |
| --- | --- |
| `apps/web/app/routes` | Pages |
| `apps/web/app/components` | Shared parts, patterns and product artwork |
| `apps/web/app/lib` | Catalog, cart, money and seller logic, with tests |
| `apps/web/app/app.css` | Colours, typefaces and motion |
| `apps/web/app/lib/brand.ts` | Platform name and tagline |
| `apps/api` | Express API and database, added in phase 2 |

## Progress

- [x] Phase 1: design system, home, product and seller Today screens
- [ ] Phase 2: Express API, MongoDB, accounts, roles and uploads
- [ ] Phase 3: seller onboarding, products and stock
- [ ] Phase 4: search, checkout, split orders and returns
- [ ] Phase 5: ledger, payouts and admin
- [ ] Phase 6: AI features, without an LLM API
- [ ] Phase 7: security review and launch

Phase 1 uses sample data from `apps/web/app/lib`. Nothing is saved on a server yet.
