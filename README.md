# Allkind

A marketplace where anyone can sell anything, new or used. One order can hold things from several sellers, and each seller packs, ships and gets paid separately. Built with MongoDB, Express, React and Node.js.

## Run it

You need [Node.js](https://nodejs.org) 22.22 or newer. Nothing else has to be installed or set up.

```bash
npm install
npm run dev
```

On Windows you can double-click `start.bat` instead.

Open http://localhost:5173 when the terminal says `API ready`.

The first start needs the internet and takes a few minutes. It creates `.env`, gets MongoDB (using yours if version 6 or newer is installed, or downloading a copy), adds sample shops and orders, and downloads about 330 MB of AI models. The site works while the models download. After that it runs without the internet.

### Sample accounts

The login page has a button for each one. The password is `allkind-demo`.

| Account | What to look at |
| --- | --- |
| `buyer@allkind.test` | Orders, a return, history and suggestions |
| `seller@allkind.test` | Today, orders, products, stock and accounts |
| `admin@allkind.test` | A shop waiting for approval, a report, and the platform's books |

To start again with fresh sample data, stop the site and delete `apps/api/.data`.

Emails aren't really sent. Their text, with the links, is printed in the terminal.

## What it does

**Buyers** search by words, by meaning, in Roman Urdu or with a photo, pay cash or with test money, follow each parcel, return things, review what they received and ask questions. They can see and erase their history.

**Sellers** get a list of what to do today, a product editor with cut-out pictures and listing ideas, spreadsheet import, a stock history that can't be edited, and accounts with commission, costs, expenses and profit.

**Admins** approve shops and flagged listings, settle disputes and reports, record payouts, and can turn on two-step login.

## How it works

| Part | Where | Notes |
| --- | --- | --- |
| Website | `apps/web` | React Router with server rendering, Tailwind, three.js |
| API | `apps/api` | Express, Mongoose, zod |
| AI service | `apps/ai` | Open models running on this computer. No outside AI service is used |
| Database | MongoDB | A replica set, because orders use transactions |

- **Money** is stored in whole paisa. Every change is an entry in a double-entry ledger that can only be added to (`services/ledger.ts`). Commission is 10% of goods, never of delivery.
- **Cash on delivery** goes to the seller, who then owes the commission. Online money is held until delivery.
- **Stock** is reserved inside the same transaction as the order, so the last one can't be sold twice (`services/stock.ts`, `services/orders.ts`).
- **Items that can't be sold** are checked in `lib/policy.ts` when someone tries to list them.

### Smart features

| Feature | How |
| --- | --- |
| Search by meaning | Sentence vectors, added after exact and misspelt matches |
| Search by photo | CLIP picture vectors |
| Similar things, picked for you | Meaning, looks, words, and recent views and purchases |
| Bought together | How much more often two things share an order than chance explains |
| Department, search words and price ideas | Both models, and prices of similar listings |
| Background removal | A segmentation model |
| Stock forecast | Weighted daily sales, with recent days counting more |
| Review themes | Each sentence compared with happy and unhappy examples |
| Copied pictures, risky cash orders | Near-identical pictures in two shops, and past refusals. A person always decides |

Set `AI_URL=off` in `.env` to turn off the features that need models.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev:watch` | Same as `npm run dev`, but restarts the API when its code changes |
| `npm test` | API and website tests |
| `npm run test:e2e` | Browser tests, after `npm run build` and `npx playwright install chromium` |
| `npm run typecheck` | Checks types everywhere |
| `npm run check:search` | Scores search against 29 questions while the site is running |
| `npm run admin -- you@example.com` | Makes someone an admin while the site is running |
| `npm run backup` | Saves everything into `backups` |
| `npm run restore -- backups/<name>` | Puts a backup into an empty database |

Before putting it online, read [docs/launch.md](docs/launch.md).

## Credits

The sample products are 3D scans from [Poly Haven](https://polyhaven.com), released as CC0. The pictures were rendered for this project. The typeface is Mona Sans. Models: paraphrase-multilingual-MiniLM-L12-v2 and ormbg (Apache 2.0), CLIP ViT-B/32 (MIT).
