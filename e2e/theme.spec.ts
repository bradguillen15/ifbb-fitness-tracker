import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

const themeGroup = (page: import("@playwright/test").Page) =>
  page.getByRole("radiogroup", { name: "Tema" }).filter({ visible: true });

test.describe("theme", () => {
  for (const scheme of ["light", "dark"] as const) {
    test(`defaults to dark with no stored choice, ignoring an OS that prefers ${scheme}`, async ({ browser }) => {
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      await gotoReady(page, "/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await context.close();
    });
  }

  test("offers only Claro and Oscuro", async ({ page }) => {
    await gotoReady(page, "/perfil");
    await expect(themeGroup(page).getByRole("radio")).toHaveText(["Claro", "Oscuro"]);
  });

  test("a stored system value migrates to dark", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "light" });
    await context.addInitScript(() => localStorage.setItem("ifbb-theme", "system"));
    const page = await context.newPage();
    await gotoReady(page, "/perfil");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(themeGroup(page).getByRole("radio", { name: "Oscuro" })).toHaveAttribute("aria-checked", "true");
    await context.close();
  });

  test("choosing light persists across a reload", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await gotoReady(page, "/perfil");
    await themeGroup(page).getByRole("radio", { name: "Claro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await gotoReady(page, "/perfil");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(themeGroup(page).getByRole("radio", { name: "Claro" })).toHaveAttribute("aria-checked", "true");
    await context.close();
  });
});
