import { expect, test } from "@playwright/test";

test("Android guide works without a recording or JavaScript", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  const media: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "media" || request.url().includes("citrus-care-tutorial")) {
      media.push(request.url());
    }
  });
  await page.goto("/#how-it-works");
  const guide = page.locator("#how-it-works");
  await expect(guide.getByRole("listitem")).toHaveCount(3);
  await expect(guide).toContainText("Add plant");
  await expect(guide).toContainText("Assess");
  await expect(guide).toContainText("Analyze");
  await expect(page.locator("video, a[href$='.mp4']")).toHaveCount(0);
  expect(media).toEqual([]);

  const download = page.locator("#get-the-app");
  await expect(download.getByRole("link", { name: "Download the APK" })).toHaveAttribute(
    "href",
    "https://github.com/ozimid/citrus-care/releases/latest/download/citrus-care.apk",
  );
  await expect(download).toContainText("Check for updates");
  await expect(download).toContainText("Do not uninstall");
  await page.close();
});

test("the walkthrough still fits a narrow screen with larger text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#how-it-works");
  await page.addStyleTag({ content: "html { font-size: 125% }" });
  const guide = page.locator("#how-it-works");
  for (const name of ["Photo", "Insights", "Progress"]) {
    await guide.getByRole("tab", { name }).click();
    await expect(guide.getByRole("tabpanel", { name })).toBeVisible();
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});
