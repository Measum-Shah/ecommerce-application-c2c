# Before going online

The project runs completely on one computer. These things are needed before real people use it.

## Needs a decision or an account from the owner

- [ ] A domain and a server with at least 4 GB of memory
- [ ] An email service (`SMTP_URL`), and SPF, DKIM and DMARC records for the domain
- [ ] A payment company. Online payment is a test button that doesn't exist in production, so buyers can only pay cash until one is connected. Its confirmed notification should call `paymentArrived` in `services/orders.ts`
- [ ] Payouts. Admins record bank transfers by hand; the site doesn't move money
- [ ] Terms, a privacy policy and a returns policy, checked by a lawyer, and advice on sales tax
- [ ] Replace the sample products. Some of the scans show real brand names

## Set up the server

1. Put `WEB_URL`, `SMTP_URL` and `MAIL_FROM` in `.env`.
2. Run `docker compose up -d --build`. The Docker files haven't been run on a real server yet, so try them on a test one first.
3. Put Caddy or nginx in front of port 3000 for HTTPS. The database, API and AI service stay private.
4. Join on the site, make yourself an admin with `docker compose exec api node apps/api/src/scripts/make-admin.ts you@example.com`, then turn on two-step login under Admin, Security.

## Keep it safe

- [ ] A backup every night, copied to another place, and one practice restore
- [ ] An alert when `/health` on the API doesn't answer
- [ ] Look at Admin, Money every day. It says whether the books balance
