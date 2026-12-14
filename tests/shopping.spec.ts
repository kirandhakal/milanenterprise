import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function welcome(page: Page) {
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto("/");
  await expect(page.locator(".loading")).toHaveCount(0);
}
test("quick shopping, persistence, scanning, payment and PDF without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...rest: unknown[]) {
        return type === "webgl2" ? null : Reflect.apply(original, this, [type, ...rest]);
      },
    });
  });
  await welcome(page);
  await button(page, "Enter store").click();
  await button(page, "Add Red Apples").click();
  await button(page, "Add Fresh Cow Milk").click();
  await button(page, "List Red Apples").click();
  await page.reload();
  await button(page, "Shopping list").click();
  await expect(page.getByText("✓ Collected")).toBeVisible();
  await page.getByPlaceholder("Optional").fill("10");
  await expect(page.getByText(/Over your/)).toBeVisible();
  await button(page, "Close").click();
  await button(page, "Enter store").click();
  await page.getByText(/Cart ·/).click();
  await button(page, "Increase Red Apples").click();
  await page.getByLabel("Billing counter", { exact: true }).selectOption("1");
  await button(page, "Go to checkout").click();
  await expect(page.getByText("3 of 3 scanned")).toBeVisible();
  await page.getByLabel("Cash received").fill("1");
  await expect(page.getByText(/Simulate payment/)).toBeDisabled();
  await page.getByLabel("Cash received").fill("2000");
  await page.getByText(/Simulate payment/).click();
  await expect(page.locator("pre")).toContainText("Counter 2");
  const download = page.waitForEvent("download");
  await button(page, "Save PDF").click();
  expect((await download).suggestedFilename()).toMatch(/^ME-.+\.pdf$/);
  await button(page, "Collect bags & exit").click();
  await expect(button(page, "Enter store")).toBeVisible();
});
test("phone basket, guidance, inspection, cart and counter", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await welcome(page);
  await page.screenshot({ path: "test-results/phone.png" });
  await button(page, "Basket").click();
  await button(page, "Enter store").click();
  await button(page, "Search products").click();
  await page.getByRole("textbox").fill("milk");
  await button(page, "Locate Fresh Cow Milk").click();
  await expect(page.locator(".focus")).toContainText("Fresh Cow Milk");
  await page.screenshot({ path: "test-results/guide.png" });
  await page.keyboard.press("e");
  await expect(page.getByRole("heading", { name: "Fresh Cow Milk" })).toBeVisible();
  await page.keyboard.press("r");
  await page.keyboard.press("f");
  await expect(page.locator(".count")).toContainText("1");
  await button(page, "Checkout").click();
  await expect(page.getByText("1 of 1 scanned")).toBeVisible();
  await page.getByLabel("Payment method").selectOption("eSewa");
  await page.getByText(/Simulate payment/).click();
  await expect(page.locator("pre")).toContainText("Demo eSewa");
  expect(errors).toEqual([]);
});
test("desktop guided route, raycast pickup, trolley, movement and receipt", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await welcome(page);
  await button(page, "Enter store").click();
  await expect(button(page, "Search products")).toBeVisible();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: "test-results/inside.png" });
  await page.keyboard.press("/");
  await page.getByRole("textbox").fill("milk");
  await button(page, "Locate Fresh Cow Milk").click();
  await expect(page.locator(".focus")).toContainText("Fresh Cow Milk", { timeout: 45000 });
  await page.waitForTimeout(800);
  console.log(
    "Software-rendered FPS at shelf",
    await page.locator("canvas").first().getAttribute("data-fps"),
  );
  await page.mouse.click(540, 360);
  await expect(page.getByRole("heading", { name: "Fresh Cow Milk" })).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.locator(".count")).toContainText("1");
  await page.keyboard.down("s");
  await page.waitForTimeout(600);
  await page.keyboard.up("s");
  await page.keyboard.press("c");
  await button(page, "Go to checkout").click();
  await expect(page.getByText("1 of 1 scanned")).toBeVisible({ timeout: 40000 });
  await page.screenshot({ path: "test-results/counter.png" });
  await page.getByText(/Simulate payment/).click();
  await expect(page.locator("pre")).toContainText("Fresh Cow Milk");
  expect(errors).toEqual([]);
});
