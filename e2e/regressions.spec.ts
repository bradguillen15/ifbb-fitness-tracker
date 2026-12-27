import { expect, test, type Page } from "@playwright/test";
import { resetRegisterRateLimit } from "./db";
import { gotoReady, logSession, newUserPage, signIn } from "./helpers";

test.beforeEach(resetRegisterRateLimit);

const PASSWORD = "e2e-password-1";
const LONG_NAME = "María de los Ángeles Fernández Rodríguez de la Santísima Trinidad";

/** A fresh account with a profile, so these tests never change the shared demo users. */
async function register(page: Page): Promise<string> {
  const email = `regression.${Date.now()}@e2e.test`;
  await gotoReady(page, "/registro");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await gotoReady(page, "/perfil");
  await page.getByRole("button", { name: "Mujer" }).click();
  await saveProfile(page);
  return email;
}

async function saveProfile(page: Page) {
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado").first()).toBeVisible();
}

const weightRows = (page: Page) => page.getByRole("list", { name: "Registros de peso" }).getByRole("listitem");

async function addWeight(page: Page, kg: string) {
  await page.getByLabel("Peso (kg)").fill(kg);
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
}

test("a guest name that is too long is cut, and the sessions stay", async ({ page }) => {
  await logSession(page, "e2e-long-name");
  await gotoReady(page, "/perfil");
  await page.getByLabel("Nombre").fill(LONG_NAME);
  await expect(page.getByLabel("Nombre")).toHaveValue(LONG_NAME.slice(0, 60));
  await saveProfile(page);
  await gotoReady(page, "/historial");
  await expect(page.getByText("e2e-long-name")).toBeVisible();
});

test("a profile that cannot be saved shows the error and keeps what was typed", async ({ page }) => {
  await register(page);
  await page.getByLabel("Nombre").fill("Nombre nuevo");
  await page.route("**/perfil", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("No se pudo guardar el perfil. Intenta de nuevo.")).toBeVisible();
  await expect(page.getByLabel("Nombre")).toHaveValue("Nombre nuevo");
  await page.unroute("**/perfil");
  await saveProfile(page);
});

test("saving from an outdated device keeps the weights added on another one", async ({ page, browser, baseURL }) => {
  const email = await register(page);
  const context = await browser.newContext({ baseURL, locale: "es-ES" });
  const other = await context.newPage();
  await signIn(other, email, PASSWORD);
  await gotoReady(other, "/peso");
  await addWeight(other, "82");
  await expect(weightRows(other)).toHaveCount(1);

  await page.getByLabel(/^Altura/).fill("170");
  await saveProfile(page);

  await gotoReady(other, "/peso");
  await expect(weightRows(other)).toHaveCount(1);
  await expect(weightRows(other)).toContainText("82 kg");
  await context.close();
});

test("the last admin cannot delete their account", async ({ browser, baseURL }) => {
  const { page, close } = await newUserPage(browser, baseURL, "admin@demo.local");
  await gotoReady(page, "/perfil");
  await page.getByRole("button", { name: "Eliminar cuenta" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(page.getByText(/Eres el único administrador/)).toBeVisible();
  await gotoReady(page, "/admin");
  await expect(page.getByRole("heading", { name: "Usuarios y administradores" })).toBeVisible();
  await close();
});

test("a session can be saved after the catalog changed under an open form", async ({ page }) => {
  await register(page);
  // The page loads a catalog whose first Bronce exercise no longer exists on the server.
  await page.route("**/api/catalog", async (route) => {
    const catalog = await (await route.fetch()).json();
    Object.assign(catalog.categories.find((c: { id: string }) => c.id === "bronce").exercises[0], {
      id: "bronce-retirado",
      name: "Ejercicio retirado",
    });
    await route.fulfill({ json: catalog });
  });
  await gotoReady(page, "/registrar");
  await expect(page.getByText("Ejercicio retirado")).toBeVisible();
  const inputs = page.getByLabel(/^Repeticiones de /);
  for (let i = 0; i < 6; i++) await inputs.nth(i).fill("10");
  await page.unroute("**/api/catalog");

  const save = page.getByRole("button", { name: "Guardar sesión" });
  await save.click();
  await expect(page.getByText(/Los ejercicios de esta categoría cambiaron/)).toBeVisible();
  await expect(page.getByText("Ejercicio retirado")).toHaveCount(0);
  await expect(inputs.first()).toHaveValue("10");
  await save.click();
  await expect(page).toHaveURL(/\/historial$/);
});

test("undoing a deletion keeps the session in its team", async ({ page }) => {
  await register(page);
  const team = `Equipo Deshacer ${Date.now()}`;
  await gotoReady(page, "/equipos");
  await page.getByLabel("Nombre del equipo").fill(team);
  await page.getByRole("button", { name: "Crear equipo", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: team })).toBeVisible();
  await page.getByRole("tab", { name: "Sesiones" }).click();
  await page.getByRole("button", { name: "Crear sesión de equipo", exact: true }).click();
  await expect(page.getByText("Sesión de equipo creada").first()).toBeVisible();

  await gotoReady(page, "/registrar");
  const inputs = page.getByLabel(/^Repeticiones de /);
  for (let i = 0; i < 6; i++) await inputs.nth(i).fill("11");
  await page.getByLabel("Lo hice con").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Guardar sesión" }).click();
  await expect(page).toHaveURL(/\/historial$/);

  await gotoReady(page, "/historial");
  const label = page.getByRole("main").getByText(new RegExp(`Equipo: ${team}`));
  await expect(label).toBeVisible();
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(label).toHaveCount(0);
  // The undo saves the session and then links it: two Server Actions.
  let actions = 0;
  page.on("response", (r) => {
    if (r.request().method() === "POST" && r.request().headers()["next-action"]) actions += 1;
  });
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect.poll(() => actions).toBeGreaterThanOrEqual(2);
  await gotoReady(page, "/historial");
  await expect(label).toBeVisible();
});

test("an app left open overnight proposes the new day", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-10T20:00:00") });
  await gotoReady(page, "/perfil");
  await page.getByRole("button", { name: "Hombre" }).click();
  await saveProfile(page);
  await gotoReady(page, "/peso");
  await addWeight(page, "80");
  await expect(weightRows(page)).toHaveCount(1);

  await page.clock.fastForward("12:00:00");
  await expect(page.getByLabel("Fecha", { exact: true })).toHaveValue("2026-12-11");
  await addWeight(page, "79");
  await expect(weightRows(page)).toHaveCount(2);
});

test("the log form follows a new main category until reps are typed", async ({ page }) => {
  await gotoReady(page, "/perfil");
  await page.getByRole("button", { name: "Hombre" }).click();
  await saveProfile(page);
  const goTo = async (name: string, path: string) => {
    await page.getByRole("navigation", { name: "Menú principal" }).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  };
  // Visited routes stay in the DOM, hidden: tell the two forms apart by their submit button.
  const profileForm = page.locator("form", { has: page.locator("button", { hasText: "Guardar perfil" }) });
  const logForm = page.locator("form", { has: page.locator("button", { hasText: "Guardar sesión" }) });
  const proposes = (name: string) =>
    expect(logForm.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");

  await goTo("Registrar sesión", "/registrar");
  await proposes("Bronce");
  await goTo("Perfil", "/perfil");
  await profileForm.getByRole("button", { name: "Oro", exact: true }).click();
  await saveProfile(page);
  await goTo("Registrar sesión", "/registrar");
  await proposes("Oro");

  await logForm.getByLabel(/^Repeticiones de /).first().fill("9");
  await goTo("Perfil", "/perfil");
  await profileForm.getByRole("button", { name: "Plata", exact: true }).click();
  await saveProfile(page);
  await goTo("Registrar sesión", "/registrar");
  await proposes("Oro");
});

test("a typed date is understood, and an invalid one is reported", async ({ page }) => {
  await logSession(page, "e2e-first");
  await gotoReady(page, "/registrar");
  await page.getByLabel(/^Repeticiones de /).first().fill("12");
  const date = page.getByLabel("Fecha", { exact: true });
  const save = page.getByRole("button", { name: "Guardar sesión" });

  await date.fill("31/02/2026");
  await save.click();
  await expect(page.getByText(/Elige la fecha de la sesión/)).toBeVisible();
  await expect(date).toHaveValue("31/02/2026");

  await date.fill("03/12/2026");
  await save.click();
  await expect(page).toHaveURL(/\/historial$/);
  await expect(page.getByRole("main").getByText("3 dic 2026").first()).toBeVisible();
});

test.describe("evening in Costa Rica", () => {
  test.use({ timezoneId: "America/Costa_Rica" });

  test("an invitation shows the local date it was sent", async ({ page }) => {
    await register(page);
    const team = `Equipo Fecha ${Date.now()}`;
    await gotoReady(page, "/equipos");
    await page.getByLabel("Nombre del equipo").fill(team);
    await page.getByRole("button", { name: "Crear equipo", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: team })).toBeVisible();
    await page.getByRole("tab", { name: "Miembros" }).click();
    await page.getByLabel("Correo de la persona").fill("admin@demo.local");
    await page.getByRole("button", { name: "Invitar", exact: true }).click();
    const today = await page.evaluate(() =>
      new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(new Date()),
    );
    await expect(page.getByRole("list", { name: "Invitaciones pendientes" })).toContainText(today);
    // Leave no pending invitation for the shared admin.
    await page.getByRole("button", { name: /^Cancelar la invitación/ }).click();
    await expect(page.getByRole("list", { name: "Invitaciones pendientes" })).toHaveCount(0);
  });
});
