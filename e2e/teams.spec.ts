import { expect, test, type Browser, type Page } from "@playwright/test";
import { resetRegisterRateLimit } from "./db";
import { gotoReady, newUserPage, signIn } from "./helpers";

test.beforeEach(resetRegisterRateLimit);

const LEADER = "atleta@demo.local";
const MEMBER = "atleta2@demo.local";
const OUTSIDER = "admin@demo.local";

/** Text inside <main>: streamed pages briefly keep a hidden copy of their content elsewhere in the DOM. */
const inMain = (page: Page, text: string | RegExp) => page.getByRole("main").getByText(text);

/** The leader creates a team on /equipos and lands on its page. Returns the team id. */
async function createTeam(page: Page, name: string, extra?: (page: Page) => Promise<void>): Promise<string> {
  await gotoReady(page, "/equipos");
  await page.getByLabel("Nombre del equipo").fill(name);
  if (extra) await extra(page);
  await page.getByRole("button", { name: "Crear equipo", exact: true }).click();
  await expect(page).toHaveURL(/\/equipos\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return page.url().split("/").pop() as string;
}

/** The leader creates an invite link and returns its URL. */
async function createInviteLink(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Crear enlace" }).click();
  const input = page.getByLabel("Enlace de invitación");
  await expect(input).toHaveValue(/\/equipos\/unirse\/[\w-]{24}$/);
  return input.inputValue();
}

/** The invitee opens the link and accepts. */
async function acceptInvite(page: Page, link: string) {
  await gotoReady(page, link);
  await page.getByRole("button", { name: "Unirme al equipo" }).click();
  await expect(page).toHaveURL(/\/equipos\/[^/]+$/);
}

async function twoUsers(browser: Browser, baseURL: string | undefined, other = MEMBER) {
  return newUserPage(browser, baseURL, other);
}

test.describe("teams", () => {
  test("guests are asked to sign in", async ({ page }) => {
    await gotoReady(page, "/equipos");
    await expect(page.getByRole("heading", { name: "Los equipos necesitan una cuenta" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ingresar" }).filter({ visible: true }).first()).toBeVisible();
  });

  test("create a team, invite someone who accepts, and the leader removes them", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const name = "Equipo e2e invitaciones";
    const teamId = await createTeam(page, name);
    await expect(page.getByRole("navigation", { name: "Menú principal" }).getByRole("link", { name: "Equipos" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const link = await createInviteLink(page);

    const second = await twoUsers(browser, baseURL);
    try {
      // The invitee has to accept: opening the link alone does not add them.
      await gotoReady(second.page, link);
      await expect(inMain(second.page, `Atleta Demo te invitó al equipo ${name}.`)).toBeVisible();
      await gotoReady(second.page, `/equipos/${teamId}`);
      await expect(second.page.getByText("This page could not be found.")).toBeVisible();

      await acceptInvite(second.page, link);
      const members = second.page.getByRole("region", { name: "Miembros" });
      await expect(members.getByText("Atleta Dos (tú)")).toBeVisible();
      await expect(members.getByText("Atleta Demo")).toBeVisible();
      // A plain member sees no leader controls.
      await expect(second.page.getByRole("region", { name: "Invitar" })).toHaveCount(0);
      await expect(second.page.getByRole("button", { name: /^Quitar a/ })).toHaveCount(0);
      await expect(second.page.getByRole("button", { name: "Salir del equipo" })).toBeEnabled();

      await gotoReady(page, `/equipos/${teamId}`);
      await expect(page.getByRole("heading", { name: "Miembros · 2" })).toBeVisible();
      await page.getByRole("button", { name: "Quitar a Atleta Dos" }).click();
      await page.getByRole("button", { name: "Sí, quitar" }).click();
      await expect(page.getByRole("heading", { name: "Miembros · 1" })).toBeVisible();

      // Access ends immediately for the removed member.
      await gotoReady(second.page, `/equipos/${teamId}`);
      await expect(second.page.getByText("This page could not be found.")).toBeVisible();
    } finally {
      await second.close();
    }
  });

  test("the leader must hand over leadership before leaving", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamId = await createTeam(page, "Equipo e2e relevo");
    const link = await createInviteLink(page);
    const second = await twoUsers(browser, baseURL);
    try {
      await acceptInvite(second.page, link);
      await gotoReady(page, `/equipos/${teamId}`);
      await expect(page.getByRole("button", { name: "Salir del equipo" })).toBeDisabled();
      await expect(inMain(page, "Antes de salir, cede el liderazgo a otro miembro.")).toBeVisible();

      await page.getByRole("button", { name: "Hacer líder a Atleta Dos" }).click();
      await page.getByRole("button", { name: "Sí, ceder" }).click();
      await expect(page.getByRole("button", { name: "Salir del equipo" })).toBeEnabled();
      await expect(page.getByRole("region", { name: "Invitar" })).toHaveCount(0);

      await page.getByRole("button", { name: "Salir del equipo" }).click();
      await page.getByRole("button", { name: "Sí, salir" }).click();
      await expect(page).toHaveURL(/\/equipos$/);
      await expect(page.getByRole("link", { name: /^Abrir Equipo e2e relevo/ })).toHaveCount(0);

      await gotoReady(second.page, `/equipos/${teamId}`);
      await expect(second.page.getByRole("region", { name: "Invitar" })).toBeVisible();
    } finally {
      await second.close();
    }
  });

  test("an outsider and a revoked link are refused", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamId = await createTeam(page, "Equipo e2e privado");
    const link = await createInviteLink(page);
    await page.getByRole("button", { name: "Desactivar enlace" }).click();
    await expect(inMain(page, "No hay un enlace activo.")).toBeVisible();

    const outsider = await twoUsers(browser, baseURL, OUTSIDER);
    try {
      await gotoReady(outsider.page, `/equipos/${teamId}`);
      await expect(outsider.page.getByText("This page could not be found.")).toBeVisible();
      await gotoReady(outsider.page, link);
      await expect(inMain(outsider.page, /no es válido, venció o fue desactivado/)).toBeVisible();
      await expect(outsider.page.getByRole("button", { name: "Unirme al equipo" })).toHaveCount(0);
    } finally {
      await outsider.close();
    }
  });
});

export { acceptInvite, createInviteLink, createTeam };
