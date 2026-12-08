import { expect, test, type Browser, type Page } from "@playwright/test";
import { linkHistoryToTeam, resetRegisterRateLimit } from "./db";
import { gotoReady, logSession, newUserPage, signIn } from "./helpers";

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

  test("members link their sessions; the detail lists only attendees, ranked", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamName = "Equipo e2e sesiones";
    const teamId = await createTeam(page, teamName);
    const link = await createInviteLink(page);

    // The leader creates a team session for today (Bronce).
    const form = page.getByRole("form", { name: "Nueva sesión de equipo" });
    await form.getByRole("button", { name: "Bronce" }).click();
    await form.getByLabel("Nombre (opcional)").fill("Circuito e2e");
    await form.getByRole("button", { name: "Crear sesión de equipo" }).click();
    const sessions = page.getByRole("region", { name: "Sesiones del equipo" });
    await expect(sessions.getByText("Circuito e2e", { exact: true })).toBeVisible();
    await expect(sessions.getByText(/0 asistentes/)).toBeVisible();

    const member = await twoUsers(browser, baseURL);
    const outsider = await twoUsers(browser, baseURL, OUTSIDER);
    try {
      await acceptInvite(member.page, link);
      await sessions.getByRole("link", { name: /Ver sesión: Circuito e2e/ }).click();
      await expect(page).toHaveURL(/\/sesiones\/[^/]+$/);
      const detailUrl = page.url();
      expect(detailUrl).toContain(`/equipos/${teamId}/sesiones/`);

      // The leader registers a 120-rep Bronce session and links it from the form.
      await gotoReady(page, "/registrar");
      await page.getByRole("group", { name: "Categoría" }).getByRole("button", { name: "Bronce" }).click();
      const inputs = page.getByLabel(/^Repeticiones de /);
      await expect(inputs).toHaveCount(6);
      for (let i = 0; i < 6; i++) await inputs.nth(i).fill("20");
      const select = page.getByLabel("Vincular a una sesión de equipo");
      await expect(select).toBeVisible();
      await select.selectOption({ label: `${teamName} · Circuito e2e` });
      await page.getByRole("button", { name: "Guardar sesión" }).click();
      await expect(page).toHaveURL(/\/historial$/);

      // The member logs a 66-rep Bronce session without linking, then links it from the team session.
      await logSession(member.page, "e2e-team-member");
      await gotoReady(member.page, detailUrl);
      await member.page.getByLabel("Mi sesión", { exact: true }).selectOption({ label: "66 reps · Entrenamiento · e2e-team-member" });
      await member.page.getByRole("button", { name: "Vincular", exact: true }).click();
      await expect(inMain(member.page, "Tu sesión está vinculada a esta sesión de equipo.")).toBeVisible();

      // Only the two attendees appear, best first.
      await gotoReady(page, detailUrl);
      const ranking = page.getByRole("list", { name: "Ranking del día" });
      const items = ranking.locator(":scope > li");
      await expect(items).toHaveCount(2);
      await expect(items.nth(0)).toContainText("Atleta Demo (tú)");
      await expect(items.nth(0)).toContainText("120 reps");
      await expect(items.nth(1)).toContainText("Atleta Dos");
      await expect(items.nth(1)).toContainText("66 reps");
      await expect(items.nth(1)).toContainText("1. ");

      // The member can unlink and drops out of the ranking.
      await member.page.getByRole("button", { name: "Desvincular" }).click();
      await expect(member.page.getByRole("list", { name: "Ranking del día" }).locator(":scope > li")).toHaveCount(1);
      await gotoReady(page, detailUrl);
      await expect(ranking.locator(":scope > li")).toHaveCount(1);

      // A non-member cannot open the team session.
      await gotoReady(outsider.page, detailUrl);
      await expect(outsider.page.getByText("This page could not be found.")).toBeVisible();
    } finally {
      await member.close();
      await outsider.close();
    }
  });

  test("a removed member's linked session stays in the record, as plain text in their history", async ({
    page,
    browser,
    baseURL,
  }) => {
    await signIn(page, LEADER);
    const teamName = "Equipo e2e registro";
    const teamId = await createTeam(page, teamName);
    const link = await createInviteLink(page);
    const form = page.getByRole("form", { name: "Nueva sesión de equipo" });
    await form.getByRole("button", { name: "Bronce" }).click();
    await form.getByLabel("Nombre (opcional)").fill("Circuito registro");
    await form.getByRole("button", { name: "Crear sesión de equipo" }).click();
    await expect(page.getByRole("region", { name: "Sesiones del equipo" }).getByText("Circuito registro", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Ver sesión: Circuito registro/ }).click();
    await expect(page).toHaveURL(/\/sesiones\/[^/]+$/);
    const detailUrl = page.url();

    const member = await twoUsers(browser, baseURL);
    try {
      await acceptInvite(member.page, link);
      await logSession(member.page, "e2e-team-record");
      await gotoReady(member.page, detailUrl);
      await member.page.getByLabel("Mi sesión", { exact: true }).selectOption({ label: "66 reps · Entrenamiento · e2e-team-record" });
      await member.page.getByRole("button", { name: "Vincular", exact: true }).click();
      await expect(inMain(member.page, "Tu sesión está vinculada a esta sesión de equipo.")).toBeVisible();

      // While a member, the label in the personal history links to the team session.
      const label = `Equipo: ${teamName} · Circuito registro`;
      await gotoReady(member.page, "/historial");
      await expect(member.page.getByRole("link", { name: label })).toHaveAttribute("href", detailUrl.replace(/^https?:\/\/[^/]+/, ""));

      await gotoReady(page, `/equipos/${teamId}`);
      await page.getByRole("button", { name: "Quitar a Atleta Dos" }).click();
      await page.getByRole("button", { name: "Sí, quitar" }).click();
      await expect(page.getByRole("heading", { name: "Miembros · 1" })).toBeVisible();

      // The record stays: plain text now, no link, and no access to the team.
      await gotoReady(member.page, "/historial");
      await expect(member.page.getByRole("main").getByText(label)).toBeVisible();
      await expect(member.page.getByRole("link", { name: label })).toHaveCount(0);
      await gotoReady(member.page, detailUrl);
      await expect(member.page.getByText("This page could not be found.")).toBeVisible();

      // The team session keeps showing who attended, flagged as a former member, outside the ranking.
      await gotoReady(page, detailUrl);
      const items = page.getByRole("list", { name: "Ranking del día" }).locator(":scope > li");
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Dos");
      await expect(items.first()).toContainText("(ex miembro)");
      await gotoReady(page, `/equipos/${teamId}`);
      await expect(page.getByRole("region", { name: "Ranking del equipo" }).getByRole("status")).toBeVisible();
    } finally {
      await member.close();
    }
  });

  test("the team ranking uses each member's best linked session and filters by category, sex and type", async ({
    page,
    browser,
    baseURL,
  }) => {
    await signIn(page, LEADER);
    const teamId = await createTeam(page, "Equipo e2e ranking");
    const link = await createInviteLink(page);
    const member = await twoUsers(browser, baseURL);
    try {
      await acceptInvite(member.page, link);
      await gotoReady(page, `/equipos/${teamId}`);

      // Nobody has linked a session yet: the seeded personal history alone does not count.
      const ranking = page.getByRole("region", { name: "Ranking del equipo" });
      await expect(ranking.getByRole("status")).toHaveText("Nadie tiene sesiones completas vinculadas con estos filtros.");
      await linkHistoryToTeam(teamId, ["demo-atleta", "demo-atleta2"]);
      await gotoReady(page, `/equipos/${teamId}`);

      const items = ranking.getByRole("list", { name: "Ranking del equipo" }).locator(":scope > li");
      const filter = (group: string, option: string) =>
        ranking.getByRole("group", { name: group }).getByRole("button", { name: option, exact: true }).click();

      // Seeded history: Atleta Demo peaks at 213 (Bronce) and 186 (Plata), Atleta Dos at 139 (Bronce).
      await expect(items).toHaveCount(2);
      await expect(items.nth(0)).toContainText("Atleta Demo");
      await expect(items.nth(0)).toContainText("213 reps");
      await expect(items.nth(1)).toContainText("Atleta Dos");
      await expect(items.nth(1)).toContainText("139 reps");

      await filter("Categoría", "Plata");
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Demo");
      await expect(items.first()).toContainText("186 reps");

      await filter("Categoría", "Bronce");
      await expect(items).toHaveCount(2);

      await ranking.getByRole("group", { name: "Sexo" }).getByRole("button", { name: "Mujer" }).click();
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Dos");
      await ranking.getByRole("group", { name: "Sexo" }).getByRole("button", { name: "Hombre" }).click();
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Demo");

      await ranking.getByRole("group", { name: "Tipo de sesión" }).getByRole("button", { name: "Competencia" }).click();
      await expect(items).toHaveCount(0);
      await expect(ranking.getByRole("status")).toHaveText("Nadie tiene sesiones completas vinculadas con estos filtros.");

      // The member sees the same ranking; a team labelled Oro and women opens with those filters.
      await gotoReady(member.page, `/equipos/${teamId}`);
      await expect(
        member.page.getByRole("region", { name: "Ranking del equipo" }).getByRole("list", { name: "Ranking del equipo" }).locator(":scope > li"),
      ).toHaveCount(2);

      await createTeam(page, "Equipo e2e oro mujeres", async (p) => {
        await p.getByRole("group", { name: "Categoría del equipo (opcional)" }).getByRole("button", { name: "Oro" }).click();
        await p.getByRole("group", { name: "Equipo de" }).getByRole("button", { name: "Mujeres" }).click();
      });
      const labelled = page.getByRole("region", { name: "Ranking del equipo" });
      await expect(labelled.getByRole("group", { name: "Categoría" }).getByRole("button", { name: "Oro" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(labelled.getByRole("group", { name: "Sexo" }).getByRole("button", { name: "Mujer" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(labelled.getByRole("status")).toBeVisible();
    } finally {
      await member.close();
    }
  });
});
