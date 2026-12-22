import { expect, test, type Page } from "@playwright/test";

/** React attaches its handlers after load, so wait before the first click. */
async function visit(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(path, { waitUntil: "networkidle" });
  return errors;
}

for (const path of ["/", "/p/indigo-ajrak-kurta", "/p/tan-leather-khussa", "/p/used-android-phone", "/p/novel-bundle", "/seller"]) {
  test(`${path} loads cleanly and never scrolls sideways`, async ({ page }) => {
    const errors = await visit(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("a buyer picks a size, fills two parcels and keeps them after a reload", async ({ page }) => {
  await visit(page, "/p/indigo-ajrak-kurta");
  const add = page.getByRole("button", { name: "Add to cart" });
  await add.click();
  await expect(page.getByText("Choose size first.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "XL sold out" })).toBeDisabled();

  await page.locator("label", { hasText: /^M$/ }).click();
  await add.click();
  const cart = page.getByRole("dialog");
  await expect(cart.getByRole("heading", { name: "One parcel" })).toBeVisible();
  const more = cart.getByRole("button", { name: "One more Indigo ajrak kurta" });
  await more.click();
  await more.click();
  await expect(more).toBeDisabled(); // only 3 in stock
  await page.keyboard.press("Escape");

  await page.getByRole("searchbox").fill("joota");
  await page.getByRole("link", { name: /Tan leather khussa/ }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tan leather khussa");
  await page.locator("label", { hasText: /^42$/ }).click();
  await add.click();
  await expect(cart.getByRole("heading", { name: "2 parcels" })).toBeVisible();
  await expect(cart.getByText("Rs 19,000")).toBeVisible(); // 3 x 4,850 + 3,900 + 250 + 300

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open cart, 4 items" }).click();
  await expect(cart.getByRole("heading", { name: "2 parcels" })).toBeVisible();
});

test("viewed products appear on the home page and can be cleared", async ({ page }) => {
  await visit(page, "/p/willow-cricket-bat");
  await visit(page, "/");
  const viewed = page.getByRole("region", { name: "You were looking at" });
  await expect(viewed.getByRole("link", { name: /Willow cricket bat/ })).toBeVisible();
  await viewed.getByRole("button", { name: "Clear history" }).click();
  await expect(viewed).toBeHidden();
});

test("walking into a shop fills the stall with that department", async ({ page }) => {
  await visit(page, "/");
  await page.getByRole("button", { name: "Walk into Electronics" }).click();
  await expect(page.getByRole("heading", { name: "Out on the stall today" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Products on the stall" }).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Books", exact: true }).click();
  await expect(page.getByRole("list", { name: "Products on the stall" }).getByRole("listitem")).toHaveCount(1);
});

test("used products say so and describe their wear", async ({ page }) => {
  await visit(page, "/p/used-android-phone");
  await expect(page.getByText("battery holds 91%")).toBeVisible();
  await page.locator("label", { hasText: /^256 GB$/ }).click();
  await expect(page.getByText("Only 1 left")).toBeVisible();
});

test("dark mode is remembered", async ({ page }) => {
  await visit(page, "/");
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a seller packs an order and can undo it", async ({ page }) => {
  await visit(page, "/seller");
  const pack = page.getByRole("button", { name: "Mark as packed" });
  await expect(pack).toBeDisabled();
  await expect(page.getByText("1 × Phulkari table lamp, Rose phulkari")).toBeVisible();
  await page.getByRole("checkbox").nth(0).check();
  await expect(pack).toBeDisabled(); // two different items in this order
  await page.getByRole("checkbox").nth(1).check();
  await pack.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("5 things need you today");
  await page.getByRole("button", { name: "Undo Order 2041 packed" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 things need you today");
});

test("an unknown product gives a real 404", async ({ page }) => {
  const response = await page.goto("/p/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
});
