import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { apiEnv } from "./setup.ts";

/* Uses the sample accounts and products. */
async function logIn(page: Page, who: string) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(`${who}@allkind.test`);
  await page.getByLabel("Password").fill("allkind-demo");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
}
const as = async (browser: Browser, who: string) => { const page = await (await browser.newContext()).newPage(); await logIn(page, who); return page; };
const go = (page: Page, url: string) => page.goto(url, { waitUntil: "networkidle" });
const picture = path.resolve(import.meta.dirname, "../public/things/kettle.webp");

test("an order goes from cart to door, then comes back as a return", async ({ page: buyer, browser }) => {
  test.setTimeout(90_000);
  // One person can review a product once, so each run has a new buyer.
  const email = `omar-${Date.now()}@example.com`;
  await go(buyer, "/join");
  await buyer.getByLabel("Your name").fill("Omar Farooq");
  await buyer.getByLabel("Email").fill(email);
  await buyer.getByLabel("Password").fill("correct horse battery");
  await buyer.getByRole("button", { name: "Join", exact: true }).click();
  await expect(buyer).toHaveURL(/\/account$/);
  const mail = () => fs.readFileSync(apiEnv.MAIL_FILE, "utf8").split("\n").find((l) => l.includes(email));
  await expect.poll(mail).toBeTruthy();
  await buyer.goto((JSON.parse(mail()!) as { text: string }).text.match(/http\S+/)![0]);
  await expect(buyer.getByText("Your email address is confirmed.")).toBeVisible();
  await go(buyer, "/p/alarm-clock");
  await buyer.getByRole("button", { name: "Add to cart" }).click();
  await buyer.getByRole("link", { name: "Check out" }).click();
  await buyer.getByLabel("Mobile number").fill("12");
  await buyer.getByLabel("City").fill("Multan");
  await buyer.getByLabel("Address").fill("House 9, Hasan Road");
  await buyer.getByRole("button", { name: "Place order" }).click();
  await expect(buyer.getByText("Enter a mobile number like 0300 1234567.")).toBeVisible();
  await buyer.getByLabel("Mobile number").fill("0300 7654321");
  await buyer.getByRole("button", { name: "Place order" }).click();
  await expect(buyer.getByRole("heading", { level: 1 })).toHaveText("It's ordered");
  await expect(buyer.getByText("Rs 4,800").first()).toBeVisible();
  await expect(buyer.getByRole("button", { name: "Open cart, 0 items" })).toBeVisible();
  const number = buyer.url().match(/orders\/(\d+)/)![1]!;

  const seller = await as(browser, "seller");
  await go(seller, "/seller/orders");
  await seller.getByRole("link", { name: new RegExp(`${number}-A`) }).click();
  await expect(seller.getByText("House 9, Hasan Road")).toBeVisible();
  await seller.getByRole("button", { name: "Mark as packed" }).click();
  await seller.getByRole("button", { name: "It's on its way" }).click();
  await expect(seller.getByText("Say who is delivering it.")).toBeVisible();
  await seller.getByLabel("Courier").fill("TCS");
  await seller.getByLabel("Tracking number").fill("99887");
  await seller.getByRole("button", { name: "It's on its way" }).click();
  await expect(seller.getByText("With TCS, tracking number 99887.")).toBeVisible();

  await go(buyer, `/orders/${number}`);
  await buyer.getByRole("button", { name: "It arrived" }).click();
  await buyer.getByText("Write a review").click();
  await buyer.locator("label", { hasText: /^4$/ }).click();
  await buyer.getByLabel("Your words").fill("Loud enough for the whole street.");
  await buyer.getByRole("button", { name: "Publish review" }).click();
  await expect(buyer.getByText("You've reviewed this.")).toBeVisible();
  await buyer.getByText("Return it").click();
  await buyer.getByLabel("What is wrong with it?").fill("One bell fell off.");
  await buyer.getByRole("button", { name: "Ask for a return" }).click();
  await expect(buyer.getByText("Waiting for the seller's answer")).toBeVisible();

  await go(seller, "/seller");
  const ask = seller.getByRole("button", { name: `Return asked for order ${number}-A` });
  await ask.click();
  await seller.getByText("“One bell fell off.”").locator("..").getByRole("button", { name: "Accept return" }).click();
  await expect(seller.getByText("Return accepted")).toBeVisible();
  await seller.getByRole("button", { name: `Waiting for a return, ${number}-A` }).click();
  await seller.getByRole("button", { name: "Back, but damaged" }).filter({ visible: true }).click();
  await expect(seller.getByText("Return finished")).toBeVisible();
  await go(buyer, `/orders/${number}`);
  await expect(buyer.getByText("Refunded").first()).toBeVisible();
  await go(buyer, "/p/alarm-clock");
  await expect(buyer.getByText("Loud enough for the whole street.").first()).toBeVisible();
  await seller.context().close();
});

test("a seller lists something with a picture, and banned things are stopped", async ({ page }) => {
  await logIn(page, "seller");
  await go(page, "/seller/products/new");
  const name = `Copper kettle ${Date.now()}`;
  await page.getByLabel("Name", { exact: true }).fill("Hunting rifle");
  await page.getByText("Home", { exact: true }).click();
  await page.getByLabel("Description").fill("Holds a litre and a half. Cleaned and ready to use.");
  await page.getByLabel("Price in Rs").fill("4500");
  await page.getByLabel(/Add pictures/).setInputFiles(picture);
  await expect(page.getByRole("img", { name: "First picture" })).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("alert")).toHaveText("This can't be sold on Allkind.");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByText("Used", { exact: true }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await page.getByLabel("How worn is it?").fill("One small dent near the handle.");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/seller\/products$/);
  await expect(page.getByRole("link", { name })).toBeVisible();

  await go(page, `/find?q=${encodeURIComponent(name)}`);
  await page.getByRole("region", { name: "Results" }).getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Copper kettle");
  await expect(page.getByText("One small dent near the handle.")).toBeVisible();
});

test("accounts add up on screen, and an expense lowers the profit", async ({ page }) => {
  await logIn(page, "seller");
  await go(page, "/seller/accounts");
  const profit = () => page.locator("dl div", { hasText: "Profit" }).innerText().then((t) => Number(t.replace(/[^\d-]/g, "")));
  const before = await profit();
  await page.getByLabel("What for?").fill("Petrol");
  await page.getByLabel("Amount in Rs").fill("750");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByRole("button", { name: "Remove Petrol" }).first()).toBeVisible();
  expect(await profit()).toBe(before - 750);
  await page.getByRole("button", { name: "Remove Petrol" }).first().click();
  await expect.poll(profit).toBe(before);
  const file = await page.request.get("/seller/accounts.csv");
  expect(await file.text()).toContain("Commission");
});

test("an admin opens a waiting shop and answers a report", async ({ page }, info) => {
  await logIn(page, "admin");
  await go(page, "/admin/money");
  await expect(page.getByText("The books balance.")).toBeVisible();
  test.skip(info.project.name === "mobile", "The desktop run has already decided these.");
  await go(page, "/admin");
  const wheels = page.getByRole("form", { name: "Decide about Two Wheels" });
  await wheels.getByRole("button", { name: "Approve" }).click();
  await expect(wheels).toBeHidden();
  await go(page, "/admin/reports");
  const football = page.getByRole("form", { name: "Decide about Street football" });
  await football.getByRole("button", { name: "Nothing wrong" }).click();
  await expect(football).toBeHidden();
  await go(page, "/admin/disputes");
  await page.getByLabel(/Your decision/).fill("The shade is clearly different, so this is a fair return.");
  await page.getByRole("button", { name: "Refund the buyer" }).click();
  await expect(page.getByText("No disputes.")).toBeVisible();
});

/* Contrast, names, roles and structure, in both themes. */
const pages: Record<string, string[]> = {
  nobody: ["/find", "/p/desk-lamp", "/login", "/join", "/find/photo", "/forgot"], buyer: ["/", "/account", "/orders", "/checkout"], seller: ["/seller", "/seller/orders", "/seller/products", "/seller/products/new", "/seller/accounts", "/seller/shop", "/seller/products/import"], admin: ["/admin", "/admin/money", "/admin/log", "/admin/security"],
};
for (const [who, urls] of Object.entries(pages))
  for (const theme of ["light", "dark"])
    test(`accessible for ${who} in ${theme}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      if (who !== "nobody") await logIn(page, who);
      for (const url of urls) {
        await go(page, url);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${url} scrolls sideways`).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
        expect(violations.map((v) => `${url} ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" || ")}`)).toEqual([]);
      }
    });
