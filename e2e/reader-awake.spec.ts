import { expect, test } from "@playwright/test";
import { seedLibrary } from "./support/library";

// Headless browsers refuse real wake locks, so the page gets a counting stand-in.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const counts = { requested: 0, released: 0 };
    Object.assign(window, { wakeCounts: counts });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: async () => {
          counts.requested++;
          const lock = new EventTarget() as EventTarget & { release: () => Promise<void> };
          lock.release = async () => { counts.released++; lock.dispatchEvent(new Event("release")); };
          return lock;
        },
      },
    });
  });
});

const counts = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as never as { wakeCounts: { requested: number; released: number } }).wakeCounts);

test("the reader keeps the screen on while it is open and lets go when it is turned off", async ({ page }) => {
  const hash = await seedLibrary(page);
  await page.goto(`/ler#${hash}`);
  await page.getByRole("button", { name: "Mostrar controles de leitura" }).waitFor();
  await expect.poll(async () => (await counts(page)).requested).toBe(1);

  await page.getByRole("button", { name: "Mostrar controles de leitura" }).click();
  await page.getByRole("button", { name: "Aparência" }).click();
  const toggle = page.getByText("Tela sempre acesa").locator("xpath=ancestor::fieldset").getByRole("button");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect.poll(async () => (await counts(page)).released).toBe(1);

  await toggle.click();
  await expect.poll(async () => (await counts(page)).requested).toBe(2);
});
