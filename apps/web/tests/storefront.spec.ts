import { expect, test, type Page } from "@playwright/test";

async function visit(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/WebGL/.test(m.text()) && errors.push(m.text()));
  await page.goto(path, { waitUntil: "networkidle" });
  return errors;
}

for (const path of ["/", "/find", "/find?q=boots&sort=cheapest", "/find/photo", "/p/camera", "/p/encyclopedias", "/p/boots", "/login", "/join"]) {
  test(`${path} loads cleanly and never scrolls sideways`, async ({ page }) => {
    const errors = await visit(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("a buyer picks a size, fills two parcels and keeps them after a reload", async ({ page }) => {
  await visit(page, "/p/boots");
  const add = page.getByRole("button", { name: "Add to cart" });
  await add.click();
  await expect(page.getByText("Choose a size first.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "46 sold out" })).toBeDisabled();

  await page.locator("label", { hasText: /^42$/ }).click();
  await add.click();
  const cart = page.getByRole("dialog");
  await expect(cart.getByRole("heading", { name: "One parcel" })).toBeVisible();
  const more = cart.getByRole("button", { name: "One more Rubber boots" });
  await more.click();
  await more.click();
  await expect(more).toBeDisabled(); // only 3 in stock
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox").fill("power tool");
  await page.getByRole("dialog").getByRole("link", { name: /Cordless drill/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Cordless\s*drill/);
  await add.click();
  await expect(cart.getByRole("heading", { name: "2 parcels" })).toBeVisible();
  await expect(cart.getByText("Rs 39,200")).toBeVisible(); // 3 x 7,400 + 16,500 + 250 + 250

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open cart, 4 items" }).click();
  await expect(cart.getByRole("heading", { name: "2 parcels" })).toBeVisible();
});

test("the last one of something can only be added once", async ({ page }) => {
  await visit(page, "/p/camera");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "It's in your cart" })).toBeDisabled();
});

test("flying to a department brings its things within reach", async ({ page }) => {
  await visit(page, "/");
  await page.getByRole("navigation", { name: "Departments" }).getByRole("button", { name: "Play" }).click();
  await expect(page.getByRole("navigation", { name: "Departments" }).getByRole("button", { name: "Play" })).toHaveAttribute("aria-current", "true");
  await page.waitForTimeout(900);
  await page.locator("section[aria-label='Fly through everything']").getByRole("link", { name: /chess/ }).click();
  await expect(page).toHaveURL(/chess-set/);
});

test("the list filters by condition and by seller", async ({ page }) => {
  await visit(page, "/");
  const list = page.getByRole("list", { name: "Products", exact: true });
  await expect(list.getByRole("listitem")).not.toHaveCount(0);
  expect(await list.getByRole("listitem").count()).toBeGreaterThanOrEqual(17);
  await page.getByRole("group", { name: "Filter the list" }).getByRole("button", { name: "New" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(7);
  await page.getByRole("button", { name: "Torque" }).click();
  await expect(page.getByRole("heading", { name: "Torque" })).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(1);
});

test("used things can be pushed around the table, and opened with a click", async ({ page }) => {
  await visit(page, "/");
  const table = page.getByRole("region", { name: "Have a rummage" });
  const ball = table.getByRole("link", { name: /Street football/ });
  await ball.scrollIntoViewIfNeeded();
  const from = (await ball.boundingBox())!;
  const at = { x: from.x + from.width * 0.4, y: from.y + from.height * 0.5 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 60, at.y - 90, { steps: 5 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  expect(Math.round((await ball.boundingBox())!.x - from.x)).toBe(60);
  await table.getByRole("button", { name: "Tidy the table" }).click();
  await ball.click();
  await expect(page).toHaveURL(/football/);
});

test("without motion, everything is still reachable from the list", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page, "/");
  const height = await page.locator("section[aria-label='Fly through everything']").evaluate((el) => el.clientHeight / innerHeight);
  expect(height).toBeCloseTo(1, 1);
  await page.getByRole("link", { name: "Skip to the full list" }).click();
  await expect(page.getByRole("heading", { name: "The whole lot" })).toBeInViewport();
});

test("dark mode is remembered", async ({ page }) => {
  await visit(page, "/");
  await page.getByRole("button", { name: "Switch between light and dark" }).filter({ visible: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the sentence of filters changes what is shown", async ({ page }) => {
  await visit(page, "/find");
  await expect(page.getByRole("status").filter({ hasText: /\d\d things/ })).toBeVisible();
  await page.getByLabel("Condition").selectOption("New");
  await expect(page.getByText("7 things")).toBeVisible();
  await page.getByLabel("Highest price in rupees").fill("8000");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/max=8000/);
  await expect(page.getByRole("region", { name: "Results" }).getByRole("link", { name: /Rubber boots/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cordless drill/ })).toHaveCount(0);
});

test("an unknown product gives a real 404", async ({ page }) => {
  const response = await page.goto("/p/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page isn't here" })).toBeVisible();
});
