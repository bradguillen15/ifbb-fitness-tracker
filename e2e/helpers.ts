import { expect, type Browser, type Page } from "@playwright/test";

/**
 * Navigates and waits for hydration: the session fetch only fires from an effect,
 * so its response means client components are interactive.
 */
export async function gotoReady(page: Page, path: string) {
  await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/auth/session")),
    page.goto(path),
  ]);
}

/** Logs a full circuit of 11 reps per station (66 total) as the current user or guest. `team` picks "Lo hice con". */
export async function logSession(
  page: Page,
  notes: string,
  type: "training" | "competition" = "training",
  team?: string,
) {
  await gotoReady(page, "/registrar");

  // A guest without a local profile first picks sex and category.
  const setup = page.getByRole("button", { name: "Continuar" });
  const firstRep = page.getByLabel(/^Repeticiones de /).first();
  await expect(setup.or(firstRep)).toBeVisible();
  if (await setup.isVisible()) {
    await page.getByRole("button", { name: "Hombre" }).click();
    await setup.click();
  }

  const inputs = page.getByLabel(/^Repeticiones de /);
  await expect(inputs).toHaveCount(6);
  for (let i = 0; i < 6; i++) await inputs.nth(i).fill("11");
  await page.getByLabel("Tipo", { exact: true }).selectOption(type);
  await page.getByLabel("Notas (opcional)").fill(notes);
  if (team) await page.getByLabel("Lo hice con").selectOption({ label: team });
  await expect(page.getByText("66 reps").first()).toBeVisible();
  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await expect(page).toHaveURL(/\/historial$/);
}

export async function signIn(page: Page, email: string, password = "password") {
  await gotoReady(page, "/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

export async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(page.getByRole("navigation", { name: "Menú principal" })).toBeVisible();
}

/** A second signed-in browser context, to act as another user at the same time. */
export async function newUserPage(
  browser: Browser,
  baseURL: string | undefined,
  email: string,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL, locale: "es-ES", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await signIn(page, email);
  return { page, close: () => context.close() };
}
