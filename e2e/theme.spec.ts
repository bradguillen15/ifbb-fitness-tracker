import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

test.describe("theme", () => {
  test("renders light with no stored choice when the OS prefers light", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "light" });
    const page = await context.newPage();
    await gotoReady(page, "/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await context.close();
  });

  test("follows the OS when the preference is system", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await gotoReady(page, "/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await context.close();
  });

  test("choosing light persists across a reload and beats the OS", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await gotoReady(page, "/perfil");
    const group = page.getByRole("radiogroup", { name: "Tema" }).filter({ visible: true });
    await group.getByRole("radio", { name: "Claro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await gotoReady(page, "/perfil");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(
      page.getByRole("radiogroup", { name: "Tema" }).filter({ visible: true }).getByRole("radio", { name: "Claro" }),
    ).toHaveAttribute("aria-checked", "true");
    await context.close();
  });
});
