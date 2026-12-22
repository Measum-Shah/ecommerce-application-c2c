# Allkind

A marketplace where anyone can sell anything, new or used. Built with MongoDB, Express, React and Node.js.

## Run it

You need Node.js 22.22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. MongoDB doesn't need to be installed: the API downloads and runs its own copy the first time, and keeps the data in `apps/api/.data`.

Emails aren't really sent in development. Their text, with the links, is printed in the terminal.

### Make yourself an admin

Join on the website, then run this in a second terminal while the site is running:

```bash
npm run admin -- you@example.com
```

Log in again and open http://localhost:5173/admin. An admin account can't also own a shop.

### Settings

Copy `.env.example` to `.env` to use your own MongoDB, a real email server or other addresses. In production, `MONGODB_URI` and `SMTP_URL` are required.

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
| `apps/web/app/components` | Scroll flight, product list, rummage table, 3D viewer and shared parts |
| `apps/web/public/things`, `models` | Studio pictures and 3D models of the sample products |
| `tools/studio` | Scripts that made those pictures and models |
| `apps/web/app/lib` | Catalog, cart, money and seller logic, with tests |
| `apps/web/app/app.css` | Colours, typefaces and motion |
| `apps/web/app/lib/brand.ts` | Platform name and tagline |
| `apps/api/src/routes` | API: accounts, shops, photos and admin |
| `apps/api/src/lib/policy.ts` | Items that can't be sold |
| `apps/web/app/routes/account`, `seller` | Login, account and seller pages |

## Progress

- [x] Phase 1: design system, home, product and seller Today screens
- [x] Phase 2: Express API, MongoDB, accounts, roles and uploads
- [ ] Phase 3: seller onboarding, products and stock
- [ ] Phase 4: search, checkout, split orders and returns
- [ ] Phase 5: ledger, payouts and admin
- [ ] Phase 6: AI features, without an LLM API
- [ ] Phase 7: two-factor login for admins, security review and launch

The sample products are 3D scans from [Poly Haven](https://polyhaven.com), released as CC0. The pictures were rendered for this project from those scans.

Accounts, shops and pictures are saved in the database. Products, orders and sales are still sample data from `apps/web/app/lib`.
