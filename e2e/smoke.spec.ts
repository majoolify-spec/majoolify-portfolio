import { expect, test } from "@playwright/test";

test("@smoke renders the English homepage", async ({ page }) => {
  await page.goto("/en");

  await expect(page.getByRole("heading", { level: 1, name: /build and ship/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Visit wishfora\.com/i })).toBeVisible();
});

test("@smoke renders the French homepage", async ({ page }) => {
  await page.goto("/fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");

  await expect(page.getByRole("heading", { name: /Je développe et je lance/i })).toBeVisible();
});

test("@smoke renders the Arabic homepage right to left", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("@smoke switches language and stays on the same page", async ({ page }) => {
  await page.goto("/en/services");
  await page.locator(".site-header summary").click();
  await page.getByRole("link", { name: "Deutsch" }).click();
  await expect(page).toHaveURL(/\/de\/services$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("@smoke renders case studies and redirects retired slugs", async ({ page }) => {
  await page.goto("/en/work/viewportkit");
  await expect(page.getByRole("heading", { level: 1, name: /ViewportKit/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Visit viewportkit\.com/i })).toBeVisible();

  await page.goto("/en/work/ai-frontend-testing-platform");
  await expect(page.getByRole("link", { name: /Figma file/i })).toBeVisible();

  await page.goto("/en/work/website-screenshot-tool");
  await expect(page).toHaveURL(/\/en\/work\/viewportkit$/);
});

test("@smoke renders standalone public pages", async ({ page }) => {
  await page.goto("/en/work");
  await expect(page.getByRole("heading", { name: /Three products, live/i })).toBeVisible();

  await page.goto("/fr/services");
  await expect(page.getByRole("heading", { name: /Ce que je peux construire/i })).toBeVisible();

  await page.goto("/en/contact");
  await expect(page.getByRole("heading", { name: /Have a product to build/i })).toBeVisible();

  await page.goto("/fr/about");
  await expect(page.getByRole("heading", { name: /Une seule personne, tout le produit/i })).toBeVisible();

  await page.goto("/en/privacy");
  await expect(page.getByRole("heading", { name: /Privacy notice/i })).toBeVisible();
});

test("@smoke switches theme and remembers it across pages", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: /Switch to dark mode/i }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");

  await page.goto("/en/about");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: /Switch to light mode/i })).toBeVisible();
});

test("@smoke presents Ahmed and his skills", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: /I build the whole product/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Browser extensions/i })).toBeVisible();

  await page.goto("/en/about");
  await expect(page.getByRole("heading", { level: 1, name: /Ahmed Majoul/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /What I can do for your product/i })).toBeVisible();
});

test("@smoke opens the dev admin route without authentication", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: /Majoolify backoffice/i })).toBeVisible();
  await expect(page.getByText(/Local development admin/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Sign in with GitHub/i })).toHaveCount(0);
});

test("@smoke supports a mocked admin publish flow", async ({ page }) => {
  await page.goto("/api/test-auth");
  await page.goto("/admin");

  await expect(page.getByRole("heading", { name: /Majoolify backoffice/i })).toBeVisible();
  await page.getByRole("button", { name: /Publish site config/i }).click();
  await expect(page.getByText(/site saved/i)).toBeVisible();
});

test("@smoke redirects the root and serves icons and the manifest", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  for (const path of ["/favicon.ico", "/icon.svg", "/apple-icon.png", "/manifest.webmanifest", "/og/home-en.jpg"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("@smoke returns 404 for unknown pages", async ({ request }) => {
  expect((await request.get("/en/work/does-not-exist")).status()).toBe(404);
  expect((await request.get("/en/old/nested/page")).status()).toBe(404);
});
