import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { apiEnv } from "./setup.ts";

const PASSWORD = "correct horse battery";
let n = 0;
const unique = () => `${Date.now().toString(36)}${n++}`;

type Mail = { to: string; subject: string; text: string };
const mailTo = (to: string) => fs.readFileSync(apiEnv.MAIL_FILE, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Mail).filter((m) => m.to === to);
const newestLink = async (to: string, subject: RegExp) => {
  await expect.poll(() => mailTo(to).at(-1)?.subject ?? "").toMatch(subject);
  return mailTo(to).at(-1)!.text.match(/http\S+/)![0];
};
const makeAdmin = (email: string) => execFileSync("node", ["src/scripts/make-admin.ts", email], { cwd: path.resolve(import.meta.dirname, "../../api"), env: { ...process.env, ...apiEnv } });

async function join(page: Page, name: string, start = "/join") {
  const email = `${name.toLowerCase()}-${unique()}@example.com`;
  await page.goto(start, { waitUntil: "networkidle" });
  if (!start.startsWith("/join")) await page.getByRole("link", { name: "Join Allkind" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page).not.toHaveURL(/\/join/);
  return email;
}

async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function logOut(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
}

const fresh = async (browser: Browser) => (await browser.newContext()).newPage();

test("a buyer joins, sees their history, changes their password and logs out", async ({ page }) => {
  const email = await join(page, "Bilal");
  await page.goto("/p/ukulele", { waitUntil: "networkidle" });
  await page.goto("/account", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bilal");
  await expect(page.getByRole("region", { name: "You looked at" }).getByRole("link", { name: "Soprano ukulele" })).toBeVisible();

  await page.getByLabel("Current password").fill("not this one");
  await page.getByLabel("New password").fill("another good password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("That isn't your current password.")).toBeVisible();
  await expect(page.getByLabel("Current password")).toBeFocused();
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password").fill("another good password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();

  await logOut(page);
  await logIn(page, email);
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await logIn(page, email, "another good password");
  await expect(page).toHaveURL(/\/account$/);
});

test("a seller opens a shop, an admin sends it back, then approves it", async ({ page, browser }) => {
  const shopName = `Lamp House ${unique()}`;

  // "Sell" takes a visitor through joining and back to where they were going.
  const email = await join(page, "Sara", "/seller");
  await expect(page).toHaveURL(/\/seller\/open$/);
  await expect(page.getByText("First, confirm your email address.")).toBeVisible();
  await page.goto(await newestLink(email, /Confirm/));
  await expect(page.getByText("Your email address is confirmed.")).toBeVisible();
  await page.getByRole("link", { name: "Open a shop" }).click();

  // A banned item is stopped at the moment of trying, without saying why in detail.
  await page.getByLabel("Shop name").fill(shopName);
  await page.getByLabel("City").fill("Vehari");
  await page.getByLabel("What do you sell?").fill("Lamps, and p1stols on request.");
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByRole("alert")).toHaveText("This can't be sold on Allkind.");
  await expect(page.getByLabel("Shop name")).toHaveValue(shopName);
  await page.getByLabel("What do you sell?").fill("Table lamps from the 1960s.");
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByText("We're looking at your shop.")).toBeVisible();

  // The admin area is invisible to sellers.
  expect((await page.goto("/admin"))!.status()).toBe(404);

  const boss = await fresh(browser);
  const bossEmail = await join(boss, "Admin");
  makeAdmin(bossEmail);
  await logIn(boss, bossEmail);
  await boss.getByRole("link", { name: "Admin area" }).click();
  const decide = boss.getByRole("form", { name: `Decide about ${shopName}` });
  await decide.getByRole("button", { name: "Send back" }).click();
  await expect(decide.getByText("Say why. The seller will read this.")).toBeVisible();
  await decide.getByLabel(/say why/).fill("Tell buyers if the wiring is new.");
  await decide.getByRole("button", { name: "Send back" }).click();
  await expect(decide).toBeHidden();

  await page.goto("/seller", { waitUntil: "networkidle" });
  await expect(page.getByRole("status").filter({ hasText: "needs a change" })).toContainText("Tell buyers if the wiring is new.");
  await page.getByRole("link", { name: "Change my shop" }).click();
  await page.getByLabel("What you sell").fill("Table lamps from the 1960s, all rewired.");
  await page.getByRole("button", { name: "Save and send again" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await boss.reload({ waitUntil: "networkidle" });
  await expect(boss.getByText("all rewired")).toBeVisible();
  await decide.getByRole("button", { name: "Approve" }).click();
  await expect(decide).toBeHidden();
  await boss.goto("/admin/log");
  await expect(boss.getByRole("listitem").filter({ hasText: `approved Shop ${shopName}` })).toBeVisible();

  await page.goto("/seller", { waitUntil: "networkidle" });
  await expect(page.getByText("We're looking at your shop.")).toHaveCount(0);
  expect(mailTo(email).at(-1)!.subject).toContain("is open");
  await boss.context().close();
});

test("a seller uploads a shop picture, and a fake one is refused", async ({ page }) => {
  const email = await join(page, "Omar");
  await page.goto(await newestLink(email, /Confirm/));
  await page.getByRole("link", { name: "Open a shop" }).click();
  await page.getByLabel("Shop name").fill(`Photo ${unique()}`);
  await page.getByLabel("City").fill("Multan");
  await page.getByLabel("What do you sell?").fill("Cameras and lenses, all tested.");
  await page.getByRole("button", { name: "Send for approval" }).click();
  await page.getByRole("link", { name: "Shop", exact: true }).click();

  const file = page.getByLabel(/Choose a JPG/);
  await file.setInputFiles({ name: "cat.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await page.getByRole("button", { name: "Upload picture" }).click();
  await expect(page.getByRole("alert")).toContainText("isn't a picture");
  await file.setInputFiles(path.resolve(import.meta.dirname, "../public/things/camera.webp"));
  await page.getByRole("button", { name: "Upload picture" }).click();
  await expect(page.getByText("Picture saved.")).toBeVisible();
  await expect.poll(() => page.getByRole("img", { name: /Picture of/ }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
});

test("a forgotten password is replaced through an email link that works once", async ({ page }) => {
  const email = await join(page, "Hina");
  await logOut(page);
  await page.goto("/forgot", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  const link = await newestLink(email, /new password/);
  await page.goto(link, { waitUntil: "networkidle" });
  await page.getByLabel("New password").fill("a completely new one");
  await page.getByRole("button", { name: "Save and log in" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/", { waitUntil: "networkidle" });
  await page.goto(link, { waitUntil: "networkidle" });
  await page.getByLabel("New password").fill("one more time please");
  await page.getByRole("button", { name: "Save and log in" }).click();
  await expect(page.getByRole("alert")).toContainText("already been used");
});

test("private pages ask for a login, and links can't send people elsewhere", async ({ page }) => {
  for (const url of ["/account", "/seller", "/seller/shop", "/seller/open", "/admin"]) {
    await page.goto(url);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(url)}$`));
  }
  const email = await join(page, "Zain");
  await logOut(page);
  await page.goto("/login?next=//evil.example/steal", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/account$/);
});
