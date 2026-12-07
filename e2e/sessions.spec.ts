import { expect, test, type Page } from "@playwright/test";
import { resetRegisterRateLimit } from "./db";
import { gotoReady, logSession, signIn } from "./helpers";

test.beforeEach(resetRegisterRateLimit);

const visible = (page: Page, text: string) => page.getByText(text).filter({ visible: true });

/** Logs a 66-rep session, edits it to 67 reps and new notes, then deletes it (with an undo). */
async function editAndDelete(page: Page, notes: string) {
  await logSession(page, notes);
  await gotoReady(page, "/historial");
  // The newest session starts expanded, so its notes and actions are on screen.
  await expect(visible(page, notes)).toBeVisible();

  // Edit: the form is prefilled with the saved values.
  await page.getByRole("link", { name: "Editar", exact: true }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/registrar\?id=/);
  await expect(page.getByRole("heading", { name: "Editar sesión" })).toBeVisible();
  await expect(page.getByLabel("Notas (opcional)")).toHaveValue(notes);
  const inputs = page.getByLabel(/^Repeticiones de /);
  await expect(inputs.first()).toHaveValue("11");
  await inputs.first().fill("12");
  await expect(page.getByText("67 reps").first()).toBeVisible();
  await page.getByLabel("Notas (opcional)").fill(`${notes}-edited`);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(/\/historial$/);
  await expect(visible(page, `${notes}-edited`)).toBeVisible();
  await expect(page.getByRole("button", { name: /Entrenamiento 67/ }).filter({ visible: true })).toBeVisible();

  // The edit survives a reload (it was stored, not just shown).
  await gotoReady(page, "/historial");
  await expect(visible(page, `${notes}-edited`)).toBeVisible();

  // Delete, undo, delete again.
  await page.getByRole("button", { name: "Borrar", exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText("Sesión borrada")).toBeVisible();
  await expect(visible(page, `${notes}-edited`)).toHaveCount(0);
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByRole("button", { name: /Entrenamiento 67/ }).filter({ visible: true })).toBeVisible();

  // The restored newest session is expanded again.
  await page.getByRole("button", { name: "Borrar", exact: true }).filter({ visible: true }).first().click();
  await gotoReady(page, "/historial");
  await expect(page.getByText(`${notes}-edited`)).toHaveCount(0);
}

test.describe("edit and delete a recorded session", () => {
  test("as a guest, stored in the browser", async ({ page }) => {
    await editAndDelete(page, "e2e-guest-edit");
    await expect(page.getByText("Aún no tienes sesiones").filter({ visible: true })).toBeVisible();
  });

  test("signed in, stored in the database", async ({ page }) => {
    await signIn(page, "atleta2@demo.local");
    await editAndDelete(page, "e2e-user-edit");
  });
});
