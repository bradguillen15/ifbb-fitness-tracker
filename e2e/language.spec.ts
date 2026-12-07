import { expect, test } from "@playwright/test";
import { gotoReady } from "./helpers";

const nav = (page: import("@playwright/test").Page, name: string) =>
  page.getByRole("navigation", { name }).filter({ visible: true });

test.describe("language", () => {
  test("follows a Spanish browser by default", async ({ browser }) => {
    const context = await browser.newContext({ locale: "es-MX" });
    const page = await context.newPage();
    await gotoReady(page, "/");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(nav(page, "Menú principal").getByRole("link", { name: "Inicio" })).toBeVisible();
    await context.close();
  });

  test("follows an English browser by default", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    const page = await context.newPage();
    await gotoReady(page, "/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(nav(page, "Main menu").getByRole("link", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "IFBB Fitness Challenge" })).toBeVisible();
    await context.close();
  });

  test("switching to English changes the copy and survives a reload", async ({ browser }) => {
    const context = await browser.newContext({ locale: "es-ES" });
    const page = await context.newPage();
    await gotoReady(page, "/perfil");
    await expect(page.getByRole("heading", { name: "Perfil" })).toBeVisible();

    const group = page.getByRole("radiogroup", { name: "Idioma" }).filter({ visible: true });
    await group.getByRole("radio", { name: "English" }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save profile" })).toBeVisible();
    await expect(nav(page, "Main menu").getByRole("link", { name: "Body weight" })).toBeVisible();

    await gotoReady(page, "/perfil");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(
      page.getByRole("radiogroup", { name: "Language" }).filter({ visible: true }).getByRole("radio", { name: "English" }),
    ).toHaveAttribute("aria-checked", "true");

    // And back: the explicit choice also beats the browser language.
    await page
      .getByRole("radiogroup", { name: "Language" })
      .filter({ visible: true })
      .getByRole("radio", { name: "Español" })
      .click();
    await expect(page.getByRole("heading", { name: "Perfil" })).toBeVisible();
    await context.close();
  });
});
