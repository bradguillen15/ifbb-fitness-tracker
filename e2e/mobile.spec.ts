import { expect, test } from "@playwright/test";
import { resetRegisterRateLimit } from "./db";
import { gotoReady, logSession, openMenu, signIn } from "./helpers";

const LOCAL_KEY = "ifbb-fitness-tracker:v1";

test.beforeEach(resetRegisterRateLimit);

test.describe("guest mode", () => {
  test("logs a full session and sees it on Home and Historial", async ({ page }) => {
    // Saving a session lands on Historial, where the progress summary and the list live.
    await logSession(page, "e2e-guest-session");

    await expect(page.getByText("Sin cuenta: tus datos se guardan en este navegador.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Progreso" })).toBeVisible();
    await expect(page.getByText("66 reps").first()).toBeVisible();

    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-guest-session")).toBeVisible();
    await expect(page.getByText("66", { exact: true }).first()).toBeVisible();
  });

  test("logs a second session right after the first with a fresh form", async ({ page }) => {
    await logSession(page, "e2e-first-session");

    // Client-side navigation back to the form: the route is kept alive by
    // Cache Components, so the form must reset itself after a save.
    await page.getByRole("link", { name: "+ Registrar sesión", exact: true }).click();
    await expect(page).toHaveURL(/\/registrar$/);

    const inputs = page.getByLabel(/^Repeticiones de /);
    await expect(inputs).toHaveCount(6);
    for (let i = 0; i < 6; i++) await expect(inputs.nth(i)).toHaveValue("");
    await expect(page.getByLabel("Notas (opcional)")).toHaveValue("");

    const submit = page.getByRole("button", { name: "Guardar sesión" });
    await expect(submit).toBeEnabled();
    for (let i = 0; i < 6; i++) await inputs.nth(i).fill("10");
    await page.getByLabel("Notas (opcional)").fill("e2e-second-session");
    // Toasts sit at the top, so the first save's toast never covers this button.
    await submit.click();
    await expect(page).toHaveURL(/\/historial$/);

    await gotoReady(page, "/historial");
    // Only the newest row starts expanded with its notes; both rows are listed.
    await expect(page.getByText("e2e-second-session")).toBeVisible();
    await expect(page.getByRole("button", { name: /Entrenamiento 60/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Entrenamiento 66/ })).toBeVisible();
  });

  test("menu offers to create an account or sign in", async ({ page }) => {
    await gotoReady(page, "/");
    await openMenu(page);
    await expect(page.getByRole("link", { name: "Crear cuenta" }).last()).toBeVisible();
    await expect(page.getByRole("link", { name: "Ingresar" })).toBeVisible();
  });
});

test.describe("accounts", () => {
  test("registers a new account and signs in", async ({ page }) => {
    const stamp = Date.now();
    await gotoReady(page, "/registro");
    await expect(page.getByLabel("Usuario")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mujer" })).toHaveCount(0);
    await page.getByLabel("Correo").fill(`ana.${stamp}@e2e.test`);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await gotoReady(page, "/historial");
    await expect(page.getByText("Aún no tienes sesiones").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Sin cuenta: tus datos se guardan en este navegador.")).toHaveCount(0);
    await openMenu(page);
    await expect(page.getByRole("navigation", { name: "Menú principal" }).getByText(`ana.${stamp}`, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
  });

  test("a new account is asked for sex and category before logging a session", async ({ page }) => {
    const stamp = Date.now();
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill(`beto.${stamp}@e2e.test`);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await gotoReady(page, "/registrar");
    await expect(page.getByText("Antes de empezar")).toBeVisible();
    await logSession(page, "e2e-new-account-session");

    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-new-account-session")).toBeVisible();
  });

  test("records, edits and deletes body weights in their own section", async ({ page }) => {
    const stamp = Date.now();
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill(`eva.${stamp}@e2e.test`);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await gotoReady(page, "/peso");
    await expect(page.getByText("Antes de registrar tu peso completa tu perfil")).toBeVisible();

    await gotoReady(page, "/perfil");
    await page.getByRole("button", { name: "Mujer" }).click();
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByText("Perfil guardado")).toBeVisible();

    await gotoReady(page, "/peso");
    const add = async (date: string, kg: string) => {
      await page.getByLabel("Fecha", { exact: true }).fill(date);
      await page.getByLabel("Peso (kg)").fill(kg);
      await page.getByRole("button", { name: "Añadir", exact: true }).click();
      await expect(page.getByText("Peso guardado")).toBeVisible();
    };
    await add("2026-11-01", "64,5");
    await add("2026-12-01", "63");

    const list = page.getByRole("list", { name: "Registros de peso" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByRole("listitem").first()).toContainText("1 dic 2026");
    await expect(list.getByRole("listitem").first()).toContainText("63 kg");
    await expect(list.getByRole("listitem").last()).toContainText("64,5 kg");
    await expect(page.getByRole("img", { name: /Gráfica del peso corporal\. 2 registros/ })).toBeVisible();

    await list.getByRole("button", { name: "Editar el peso del 1 dic 2026" }).click();
    await page.getByLabel("Peso en kg del 1 dic 2026").fill("62.4");
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(list.getByRole("listitem").first()).toContainText("62,4 kg");

    await gotoReady(page, "/peso");
    await expect(page.getByRole("list", { name: "Registros de peso" }).getByRole("listitem")).toHaveCount(2);

    await page
      .getByRole("list", { name: "Registros de peso" })
      .getByRole("button", { name: "Eliminar el peso del 1 nov 2026" })
      .click();
    await expect(page.getByRole("list", { name: "Registros de peso" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("img", { name: /Gráfica del peso corporal\. 1 registro\./ })).toBeVisible();
  });

  test("deletes the account with its data and the credentials stop working", async ({ page }) => {
    const email = `fran.${Date.now()}@e2e.test`;
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill(email);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await logSession(page, "e2e-delete-account-session");

    await gotoReady(page, "/perfil");
    await page.getByRole("button", { name: "Eliminar cuenta" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("¿Eliminar tu cuenta?");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Eliminar cuenta" }).click();
    await dialog.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.getByText("Cuenta eliminada")).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await gotoReady(page, "/historial");
    await expect(page.getByText("Sin cuenta: tus datos se guardan en este navegador.")).toBeVisible();

    await gotoReady(page, "/ingresar");
    await page.getByLabel("Correo").fill(email);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
    await expect(page).toHaveURL(/\/ingresar$/);
  });

  test("saves the height in Perfil and it survives a reload", async ({ page }) => {
    const stamp = Date.now();
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill(`dani.${stamp}@e2e.test`);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await gotoReady(page, "/perfil");
    await page.getByRole("button", { name: "Hombre" }).click();
    await page.getByLabel("Altura (cm, opcional)").fill("300");
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByText("Escribe una altura válida")).toBeVisible();

    await page.getByLabel("Altura (cm, opcional)").fill("178.5");
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByText("Perfil guardado")).toBeVisible();

    await gotoReady(page, "/perfil");
    await expect(page.getByLabel("Altura (cm, opcional)")).toHaveValue("178.5");
  });

  test("rejects a duplicate email in Spanish", async ({ page }) => {
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill("atleta@demo.local");
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(page.getByText("Ya existe una cuenta con este correo.")).toBeVisible();
    await expect(page).toHaveURL(/\/registro$/);
  });

  test("hides the Google button when Google is not configured", async ({ page }) => {
    for (const path of ["/ingresar", "/registro"]) {
      await gotoReady(page, path);
      await expect(page.getByLabel("Correo")).toBeVisible();
      // Let the per-request provider flag stream in before asserting its absence.
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("button", { name: "Continuar con Google" })).toHaveCount(0);
    }
  });

  test("auth forms do not shift once visible", async ({ page }) => {
    for (const path of ["/ingresar", "/registro"]) {
      await gotoReady(page, path);
      const submit = page.getByRole("button", { name: /^(Ingresar|Crear cuenta)$/ });
      await expect(submit).toBeVisible();
      const before = await submit.boundingBox();
      await page.waitForLoadState("networkidle");
      expect(await submit.boundingBox()).toEqual(before);
    }
  });

  test("a signed-in user is redirected away from the login form", async ({ page }) => {
    await signIn(page, "atleta@demo.local");
    await page.goto("/ingresar");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel("Correo")).toBeHidden();
  });

  test("rejects a wrong password", async ({ page }) => {
    await gotoReady(page, "/ingresar");
    await page.getByLabel("Correo").fill("atleta@demo.local");
    await page.getByLabel("Contraseña").fill("not-the-password");
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
  });

  test("demo user logs a session, sees it in Historial, and it lives in the database", async ({ page }) => {
    await signIn(page, "atleta@demo.local");
    await logSession(page, "e2e-atleta-session");

    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-atleta-session")).toBeVisible();
    // The seeded history is still there next to the new session.
    await expect(page.getByText(/16 sesiones/)).toBeVisible();

    // Nothing was written to this browser.
    expect(await page.evaluate((key) => window.localStorage.getItem(key), LOCAL_KEY)).toBeNull();

    // Signing out brings back the empty guest view: the data is not in the browser.
    await openMenu(page);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page.getByRole("link", { name: "Ingresar" })).toBeVisible();
    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-atleta-session")).toHaveCount(0);
  });

  test("each user only sees their own sessions", async ({ page }) => {
    await signIn(page, "atleta2@demo.local");
    await gotoReady(page, "/historial");
    await expect(page.getByText(/\d+ sesiones, de la más reciente/)).toBeVisible();
    await expect(page.getByText("e2e-atleta-session")).toHaveCount(0);
    await expect(page.getByText("e2e-guest-upload")).toHaveCount(0);
  });
});

test.describe("guest data upload (RF-26)", () => {
  test("offers to upload browser sessions after signing in, then to clear them", async ({ page }) => {
    await logSession(page, "e2e-guest-upload");

    await signIn(page, "atleta2@demo.local");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      "Tienes 1 sesión guardada en este navegador. ¿Subirlas a tu cuenta?",
    );
    await dialog.getByRole("button", { name: "Subir a mi cuenta" }).click();

    await expect(dialog).toContainText("Se subió 1 sesión a tu cuenta.");
    await dialog.getByRole("button", { name: "Borrar de este navegador" }).click();
    await expect(dialog).toBeHidden();

    expect(await page.evaluate((key) => window.localStorage.getItem(key), LOCAL_KEY)).toBeNull();

    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-guest-upload")).toBeVisible();
  });

  test("a new email account receives the guest profile and session, with no profile setup", async ({ page }) => {
    await logSession(page, "e2e-guest-profile-upload");

    const stamp = Date.now();
    await gotoReady(page, "/registro");
    await page.getByLabel("Correo").fill(`carla.${stamp}@e2e.test`);
    await page.getByLabel("Contraseña").fill("e2e-password-1");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Subir a mi cuenta" }).click();
    await expect(dialog).toContainText("Se subió 1 sesión a tu cuenta.");
    await dialog.getByRole("button", { name: "Conservar" }).click();

    await gotoReady(page, "/historial");
    await expect(page.getByText("e2e-guest-profile-upload")).toBeVisible();

    await gotoReady(page, "/registrar");
    await expect(page.getByLabel(/^Repeticiones de /).first()).toBeVisible();
    await expect(page.getByText("Antes de empezar")).toHaveCount(0);
  });
});
