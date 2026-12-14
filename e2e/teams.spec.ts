import { expect, test, type Browser, type Page } from "@playwright/test";
import { linkHistoryToTeam, resetRegisterRateLimit } from "./db";
import { gotoReady, logSession, newUserPage, signIn } from "./helpers";

test.beforeEach(resetRegisterRateLimit);

const LEADER = "atleta@demo.local";
const MEMBER = "atleta2@demo.local";
const OUTSIDER = "admin@demo.local";

/** Text inside <main>: streamed pages briefly keep a hidden copy of their content elsewhere in the DOM. */
const inMain = (page: Page, text: string | RegExp) => page.getByRole("main").getByText(text);

/** Opens one section of the team page. Members is the default, so this is a no-op when it is already selected. */
async function openTeamTab(page: Page, name: "Miembros" | "Ranking" | "Sesiones") {
  const tab = page.getByRole("tab", { name });
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
}

/** The leader creates a team on /equipos and lands on its page. Returns the team id. */
async function createTeam(page: Page, name: string): Promise<string> {
  await gotoReady(page, "/equipos");
  await page.getByLabel("Nombre del equipo").fill(name);
  await page.getByRole("button", { name: "Crear equipo", exact: true }).click();
  await expect(page).toHaveURL(/\/equipos\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return page.url().split("/").pop() as string;
}

/** The leader invites an account by email from the team page. The form lives on the members tab. */
async function invite(page: Page, email: string) {
  await openTeamTab(page, "Miembros");
  await page.getByLabel("Correo de la persona").fill(email);
  await page.getByRole("button", { name: "Invitar", exact: true }).click();
}

/** The leader invites an existing account and waits until the invitation shows as pending. */
async function inviteAndWait(page: Page, email: string, pendingName: string) {
  await invite(page, email);
  await expect(page.getByRole("list", { name: "Invitaciones pendientes" }).getByText(pendingName, { exact: true })).toBeVisible();
}

/** The invitee accepts the invitation to `teamName` from the top of their teams page. */
async function acceptInvitation(page: Page, teamName: string) {
  await gotoReady(page, "/equipos");
  await page.getByRole("button", { name: `Aceptar la invitación a ${teamName}` }).click();
  await expect(page).toHaveURL(/\/equipos\/[^/]+$/);
}

/** Invites `email` (whose account is called `name`) and has them accept. */
async function inviteAndAccept(leader: Page, invitee: Page, teamName: string, email: string, name: string) {
  await inviteAndWait(leader, email, name);
  await acceptInvitation(invitee, teamName);
}

/** Opens the "⋯" menu of one member and picks an action. */
async function openMemberMenu(page: Page, name: string) {
  await page.getByRole("region", { name: "Miembros" }).getByRole("button", { name: `Opciones para ${name}` }).click();
  return page.getByRole("menu", { name: `Opciones para ${name}` });
}

async function memberAction(page: Page, name: string, action: string, confirmLabel: string) {
  const menu = await openMemberMenu(page, name);
  await menu.getByRole("menuitem", { name: action }).click();
  await page.getByRole("dialog").getByRole("button", { name: confirmLabel }).click();
}

const navTeamsLink = (page: Page) => page.getByRole("navigation", { name: "Menú principal" }).getByRole("link", { name: /^Equipos/ });

async function twoUsers(browser: Browser, baseURL: string | undefined, other = MEMBER) {
  return newUserPage(browser, baseURL, other);
}

test.describe("teams", () => {
  test("guests are asked to sign in", async ({ page }) => {
    await gotoReady(page, "/equipos");
    await expect(page.getByRole("heading", { name: "Los equipos necesitan una cuenta" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ingresar" }).filter({ visible: true }).first()).toBeVisible();
  });

  test("invite by email: errors, badge, accept, and the leader removes the member", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const name = "Equipo e2e invitaciones";
    const teamId = await createTeam(page, name);
    await expect(navTeamsLink(page)).toHaveAttribute("aria-current", "page");

    // Nobody to invite: an unknown email is explained, and an existing member cannot be invited.
    await invite(page, "nadie@nowhere.test");
    await expect(page.getByText("No hay ninguna cuenta con ese correo.")).toBeVisible();
    await invite(page, LEADER);
    await expect(page.getByText("Esa persona ya está en el equipo.")).toBeVisible();

    const second = await twoUsers(browser, baseURL);
    try {
      await gotoReady(second.page, "/equipos");
      await expect(navTeamsLink(second.page)).toHaveText("Equipos");

      await inviteAndWait(page, MEMBER, "Atleta Dos");
      // Inviting again while pending changes nothing.
      await invite(page, MEMBER);
      await expect(page.getByRole("heading", { name: "Invitaciones pendientes · 1" })).toBeVisible();

      // The invitee sees a badge and the invitation; it does not add them by itself.
      await gotoReady(second.page, "/equipos");
      await expect(navTeamsLink(second.page)).toHaveAccessibleName("Equipos 1 invitación pendiente");
      const pending = second.page.getByRole("region", { name: "Invitaciones pendientes" });
      await expect(pending.getByText(name, { exact: true })).toBeVisible();
      await expect(pending.getByText("Te invitó Atleta Demo")).toBeVisible();
      await gotoReady(second.page, `/equipos/${teamId}`);
      await expect(second.page.getByText("This page could not be found.")).toBeVisible();

      await acceptInvitation(second.page, name);
      const members = second.page.getByRole("region", { name: "Miembros" });
      await expect(members.getByText("Atleta Dos (tú)")).toBeVisible();
      await expect(members.getByText("Atleta Demo")).toBeVisible();
      await expect(navTeamsLink(second.page)).toHaveText("Equipos");
      // A plain member sees no leader controls.
      await expect(second.page.getByRole("region", { name: "Invitar" })).toHaveCount(0);
      await expect(second.page.getByRole("button", { name: /^Opciones para/ })).toHaveCount(0);
      await expect(second.page.getByRole("button", { name: "Salir del equipo" })).toBeEnabled();

      await gotoReady(page, `/equipos/${teamId}`);
      await expect(page.getByRole("heading", { name: "Miembros · 2" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Invitaciones pendientes · 0" })).toBeVisible();
      await memberAction(page, "Atleta Dos", "Quitar del equipo", "Sí, quitar");
      await expect(page.getByRole("heading", { name: "Miembros · 1" })).toBeVisible();

      // Access ends immediately for the removed member.
      await gotoReady(second.page, `/equipos/${teamId}`);
      await expect(second.page.getByText("This page could not be found.")).toBeVisible();
    } finally {
      await second.close();
    }
  });

  test("the invitee can decline, and the leader can invite again", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const name = "Equipo e2e rechazo";
    await createTeam(page, name);
    const second = await twoUsers(browser, baseURL);
    try {
      await inviteAndWait(page, MEMBER, "Atleta Dos");
      await gotoReady(second.page, "/equipos");
      await expect(navTeamsLink(second.page)).toHaveAccessibleName("Equipos 1 invitación pendiente");
      await second.page.getByRole("button", { name: `Rechazar la invitación a ${name}` }).click();
      await expect(second.page.getByRole("region", { name: "Invitaciones pendientes" })).toHaveCount(0);
      await expect(navTeamsLink(second.page)).toHaveText("Equipos");
      await expect(second.page.getByRole("link", { name: new RegExp(`^Abrir ${name}`) })).toHaveCount(0);

      // The leader no longer sees it as pending and can send a new one.
      await page.reload();
      await expect(page.getByRole("heading", { name: "Invitaciones pendientes · 0" })).toBeVisible();
      await inviteAndWait(page, MEMBER, "Atleta Dos");
      await acceptInvitation(second.page, name);
      await expect(second.page.getByRole("region", { name: "Miembros" }).getByText("Atleta Dos (tú)")).toBeVisible();
    } finally {
      await second.close();
    }
  });

  test("the leader must hand over leadership before leaving", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamId = await createTeam(page, "Equipo e2e relevo");
    const second = await twoUsers(browser, baseURL);
    try {
      await inviteAndAccept(page, second.page, "Equipo e2e relevo", MEMBER, "Atleta Dos");
      await gotoReady(page, `/equipos/${teamId}`);
      await expect(page.getByRole("button", { name: "Salir del equipo" })).toBeDisabled();
      await expect(inMain(page, "Antes de salir, cede el liderazgo a otro miembro.")).toBeVisible();

      await memberAction(page, "Atleta Dos", "Hacer líder", "Sí, ceder");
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

  test("sub-leaders: appointed by the leader, they invite, create sessions and remove members, and lose it all when dismissed", async ({
    page,
    browser,
    baseURL,
  }) => {
    await signIn(page, LEADER);
    const name = "Equipo e2e sublideres";
    const teamId = await createTeam(page, name);
    const sub = await twoUsers(browser, baseURL);
    const guest = await twoUsers(browser, baseURL, OUTSIDER);
    try {
      await inviteAndAccept(page, sub.page, name, MEMBER, "Atleta Dos");
      await gotoReady(page, `/equipos/${teamId}`);

      // The leader's actions for the other person sit in one "⋯" menu, which fits a 390px phone.
      const members = page.getByRole("region", { name: "Miembros" });
      const row = members.getByRole("listitem").filter({ hasText: "Atleta Dos" });
      await expect(row.getByRole("button")).toHaveCount(1);
      await page.setViewportSize({ width: 390, height: 844 });
      let menu = await openMemberMenu(page, "Atleta Dos");
      await expect(menu.getByRole("menuitem")).toHaveText(["Hacer sublíder", "Hacer líder", "Quitar del equipo"]);
      for (const element of [row.getByRole("button"), ...(await menu.getByRole("menuitem").all())]) {
        const box = await element.boundingBox();
        // Layout can report 44px as 43.999. Round so a subpixel does not fail a 44px target.
        expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      // Escape closes the menu and gives the focus back to its button.
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(row.getByRole("button", { name: "Opciones para Atleta Dos" })).toBeFocused();
      await page.setViewportSize({ width: 1440, height: 900 });

      // Every action asks first, in one sentence; cancelling changes nothing.
      menu = await openMemberMenu(page, "Atleta Dos");
      await menu.getByRole("menuitem", { name: "Hacer sublíder" }).click();
      const dialog = page.getByRole("dialog", { name: "¿Hacer sublíder?" });
      await expect(dialog).toContainText("Atleta Dos podrá invitar personas, crear sesiones y quitar miembros del equipo.");
      await dialog.getByRole("button", { name: "Cancelar" }).click();
      await expect(row.getByRole("img", { name: "Sublíder" })).toHaveCount(0);

      // Confirmed, a toast says so and the row shows the sub-leader icon at once.
      await memberAction(page, "Atleta Dos", "Hacer sublíder", "Sí, hacer sublíder");
      await expect(page.getByText("Atleta Dos ahora es sublíder")).toBeVisible();
      await expect(row.getByRole("img", { name: "Sublíder" })).toBeVisible();
      await expect(members.getByRole("listitem").filter({ hasText: "Atleta Demo" }).getByRole("img", { name: "Líder" })).toBeVisible();
      menu = await openMemberMenu(page, "Atleta Dos");
      await expect(menu.getByRole("menuitem")).toHaveText(["Quitar sublíder", "Hacer líder", "Quitar del equipo"]);
      await page.keyboard.press("Escape");

      // The sub-leader gets the management cards but none of the leader-only controls.
      await gotoReady(sub.page, `/equipos/${teamId}`);
      const subMembers = sub.page.getByRole("region", { name: "Miembros" });
      await expect(subMembers.getByText("Atleta Dos (tú)")).toBeVisible();
      await expect(subMembers.getByRole("listitem").filter({ hasText: "Atleta Dos (tú)" }).getByRole("img", { name: "Sublíder" })).toBeVisible();
      await expect(sub.page.getByRole("region", { name: "Invitar" })).toBeVisible();
      await openTeamTab(sub.page, "Sesiones");
      await expect(sub.page.getByRole("form", { name: "Nueva sesión de equipo" })).toBeVisible();
      await openTeamTab(sub.page, "Miembros");
      // Its only control is removing plain members: no menu at all on the leader's row.
      await expect(subMembers.getByRole("button", { name: "Opciones para Atleta Demo" })).toHaveCount(0);
      await expect(sub.page.getByRole("button", { name: "Salir del equipo" })).toBeEnabled();
      await openTeamTab(sub.page, "Sesiones");

      // It can create a team session...
      await sub.page.getByRole("form", { name: "Nueva sesión de equipo" }).getByLabel("Nombre (opcional)").fill("Sesión del sublíder");
      await sub.page.getByRole("button", { name: "Crear sesión de equipo" }).click();
      await expect(sub.page.getByRole("region", { name: "Sesiones del equipo" }).getByText("Sesión del sublíder", { exact: true })).toBeVisible();
      await openTeamTab(sub.page, "Miembros");

      // ...and invite: the pending list shows the name and date, never the email, and the invitee sees who invited.
      await invite(sub.page, OUTSIDER);
      const pending = sub.page.getByRole("list", { name: "Invitaciones pendientes" });
      await expect(pending.getByText("Admin Demo", { exact: true })).toBeVisible();
      await expect(sub.page.getByRole("main")).not.toContainText("admin@demo.local");
      await gotoReady(guest.page, "/equipos");
      await expect(guest.page.getByRole("region", { name: "Invitaciones pendientes" }).getByText("Te invitó Atleta Dos")).toBeVisible();
      await acceptInvitation(guest.page, name);
      await expect(guest.page.getByRole("region", { name: "Miembros" })).not.toContainText("demo.local");

      // The leader's list: leader, sub-leader, then members.
      await gotoReady(page, `/equipos/${teamId}`);
      const names = members.getByRole("listitem").locator("p.font-semibold");
      await expect(names).toHaveText(["Atleta Demo (tú)", "Atleta Dos", "Admin Demo"]);

      // A sub-leader removes a plain member.
      await gotoReady(sub.page, `/equipos/${teamId}`);
      const subMenu = await openMemberMenu(sub.page, "Admin Demo");
      await expect(subMenu.getByRole("menuitem")).toHaveText(["Quitar del equipo"]);
      await subMenu.getByRole("menuitem", { name: "Quitar del equipo" }).click();
      await sub.page.getByRole("dialog").getByRole("button", { name: "Sí, quitar" }).click();
      await expect(sub.page.getByRole("heading", { name: "Miembros · 2" })).toBeVisible();
      await gotoReady(guest.page, `/equipos/${teamId}`);
      await expect(guest.page.getByText("This page could not be found.")).toBeVisible();

      // Dismissed, the sub-leader keeps the team as a member and loses every control.
      await gotoReady(page, `/equipos/${teamId}`);
      await memberAction(page, "Atleta Dos", "Quitar sublíder", "Sí, quitar sublíder");
      await expect(page.getByText("Atleta Dos ya no es sublíder")).toBeVisible();
      await expect(row.getByRole("img", { name: "Sublíder" })).toHaveCount(0);
      await gotoReady(sub.page, `/equipos/${teamId}`);
      await expect(sub.page.getByRole("heading", { name: "Miembros · 2" })).toBeVisible();
      await expect(sub.page.getByRole("region", { name: "Invitar" })).toHaveCount(0);
      await expect(sub.page.getByRole("button", { name: /^Opciones para/ })).toHaveCount(0);
      await openTeamTab(sub.page, "Sesiones");
      await expect(sub.page.getByRole("form", { name: "Nueva sesión de equipo" })).toHaveCount(0);
    } finally {
      await sub.close();
      await guest.close();
    }
  });

  test("an outsider and a cancelled invitation are refused", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamName = "Equipo e2e privado";
    const teamId = await createTeam(page, teamName);
    const outsider = await twoUsers(browser, baseURL, OUTSIDER);
    try {
      await inviteAndWait(page, OUTSIDER, "Admin Demo");
      await page.getByRole("button", { name: "Cancelar la invitación de Admin Demo" }).click();
      await expect(page.getByRole("heading", { name: "Invitaciones pendientes · 0" })).toBeVisible();

      await gotoReady(outsider.page, "/equipos");
      await expect(outsider.page.getByRole("region", { name: "Invitaciones pendientes" })).toHaveCount(0);
      await expect(navTeamsLink(outsider.page)).toHaveText("Equipos");
      await gotoReady(outsider.page, `/equipos/${teamId}`);
      await expect(outsider.page.getByText("This page could not be found.")).toBeVisible();
    } finally {
      await outsider.close();
    }
  });

  test("members link their sessions; the detail lists only attendees, ranked", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamName = "Equipo e2e sesiones";
    const teamId = await createTeam(page, teamName);

    // The leader creates a team session for today.
    await openTeamTab(page, "Sesiones");
    const form = page.getByRole("form", { name: "Nueva sesión de equipo" });
    await form.getByLabel("Nombre (opcional)").fill("Circuito e2e");
    await form.getByRole("button", { name: "Crear sesión de equipo" }).click();
    const sessions = page.getByRole("region", { name: "Sesiones del equipo" });
    await expect(sessions.getByText("Circuito e2e", { exact: true })).toBeVisible();
    await expect(sessions.getByText(/0 asistentes/)).toBeVisible();

    const member = await twoUsers(browser, baseURL);
    const outsider = await twoUsers(browser, baseURL, OUTSIDER);
    try {
      await inviteAndAccept(page, member.page, teamName, MEMBER, "Atleta Dos");
      await gotoReady(page, `/equipos/${teamId}`);
      await openTeamTab(page, "Sesiones");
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
      await member.page.getByLabel("Mi sesión", { exact: true }).selectOption({ label: "Bronce · 66 reps · Entrenamiento · e2e-team-member" });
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

  test("the ranking of a team session shows category and sex and filters by both", async ({ page, browser, baseURL }) => {
    await signIn(page, LEADER);
    const teamName = "Equipo e2e filtros del dia";
    const teamId = await createTeam(page, teamName);
    await openTeamTab(page, "Sesiones");
    const form = page.getByRole("form", { name: "Nueva sesión de equipo" });
    await form.getByLabel("Nombre (opcional)").fill("Circuito filtros");
    await form.getByRole("button", { name: "Crear sesión de equipo" }).click();
    await page.getByRole("link", { name: /Ver sesión: Circuito filtros/ }).click();
    await expect(page).toHaveURL(/\/sesiones\/[^/]+$/);
    const detailUrl = page.url();

    const member = await twoUsers(browser, baseURL);
    try {
      await gotoReady(page, `/equipos/${teamId}`);
      await inviteAndAccept(page, member.page, teamName, MEMBER, "Atleta Dos");

      // Nobody linked yet: no filters, and the empty state says so.
      await gotoReady(page, detailUrl);
      await expect(inMain(page, "Nadie ha vinculado una sesión todavía.")).toBeVisible();
      await expect(page.getByRole("group", { name: "Filtros del ranking" })).toHaveCount(0);

      // The leader logs 120 reps in Plata and links it from the form; the member links 66 in Bronce.
      await gotoReady(page, "/registrar");
      await page.getByRole("group", { name: "Categoría" }).getByRole("button", { name: "Plata" }).click();
      const inputs = page.getByLabel(/^Repeticiones de /);
      await expect(inputs).toHaveCount(6);
      for (let i = 0; i < 6; i++) await inputs.nth(i).fill("20");
      await page.getByLabel("Vincular a una sesión de equipo").selectOption({ label: `${teamName} · Circuito filtros` });
      await page.getByRole("button", { name: "Guardar sesión" }).click();
      await expect(page).toHaveURL(/\/historial$/);
      await logSession(member.page, "e2e-day-filters");
      await gotoReady(member.page, detailUrl);
      await member.page.getByLabel("Mi sesión", { exact: true }).selectOption({ label: "Bronce · 66 reps · Entrenamiento · e2e-day-filters" });
      await member.page.getByRole("button", { name: "Vincular", exact: true }).click();
      await expect(inMain(member.page, "Tu sesión está vinculada a esta sesión de equipo.")).toBeVisible();

      await gotoReady(page, detailUrl);
      const ranking = page.getByRole("region", { name: "Ranking del día" });
      const items = ranking.getByRole("list", { name: "Ranking del día" }).locator(":scope > li");
      const filters = ranking.getByRole("group", { name: "Filtros del ranking" });
      const rankOf = (item: ReturnType<typeof items.nth>) => item.locator("span").first();

      // Every entry shows its category and sex.
      await expect(items).toHaveCount(2);
      await expect(items.nth(0)).toContainText("Atleta Demo");
      await expect(items.nth(0)).toContainText("Plata · Hombre");
      await expect(items.nth(1)).toContainText("Atleta Dos");
      await expect(items.nth(1)).toContainText("Bronce · Mujer");
      await expect(rankOf(items.nth(1))).toHaveText("2");

      // Filtering recomputes the positions inside the filtered list.
      await filters.getByRole("group", { name: "Sexo" }).getByRole("button", { name: "Mujer" }).click();
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Dos");
      await expect(rankOf(items.first())).toHaveText("1");

      await filters.getByRole("group", { name: "Categoría" }).getByRole("button", { name: "Plata" }).click();
      await expect(items).toHaveCount(0);
      await expect(ranking.getByRole("status")).toHaveText("Nadie de esta sesión coincide con estos filtros.");
      // Somebody did link: the empty state is the filter one, and the filters stay to be changed.
      await expect(ranking.getByText("Nadie ha vinculado una sesión todavía.")).toHaveCount(0);

      await filters.getByRole("group", { name: "Sexo" }).getByRole("button", { name: "Todos" }).click();
      await expect(items).toHaveCount(1);
      await expect(items.first()).toContainText("Atleta Demo");
      await expect(rankOf(items.first())).toHaveText("1");

      await filters.getByRole("group", { name: "Categoría" }).getByRole("button", { name: "Todas" }).click();
      await expect(items).toHaveCount(2);
    } finally {
      await member.close();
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
    await openTeamTab(page, "Sesiones");
    const form = page.getByRole("form", { name: "Nueva sesión de equipo" });
    await form.getByLabel("Nombre (opcional)").fill("Circuito registro");
    await form.getByRole("button", { name: "Crear sesión de equipo" }).click();
    await expect(page.getByRole("region", { name: "Sesiones del equipo" }).getByText("Circuito registro", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Ver sesión: Circuito registro/ }).click();
    await expect(page).toHaveURL(/\/sesiones\/[^/]+$/);
    const detailUrl = page.url();

    const member = await twoUsers(browser, baseURL);
    try {
      await gotoReady(page, `/equipos/${teamId}`);
      await inviteAndAccept(page, member.page, teamName, MEMBER, "Atleta Dos");
      await logSession(member.page, "e2e-team-record");
      await gotoReady(member.page, detailUrl);
      await member.page.getByLabel("Mi sesión", { exact: true }).selectOption({ label: "Bronce · 66 reps · Entrenamiento · e2e-team-record" });
      await member.page.getByRole("button", { name: "Vincular", exact: true }).click();
      await expect(inMain(member.page, "Tu sesión está vinculada a esta sesión de equipo.")).toBeVisible();

      // While a member, the label in the personal history links to the team session.
      const label = `Equipo: ${teamName} · Circuito registro`;
      await gotoReady(member.page, "/historial");
      await expect(member.page.getByRole("link", { name: label })).toHaveAttribute("href", detailUrl.replace(/^https?:\/\/[^/]+/, ""));

      await gotoReady(page, `/equipos/${teamId}`);
      await memberAction(page, "Atleta Dos", "Quitar del equipo", "Sí, quitar");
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
      await openTeamTab(page, "Ranking");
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
    const member = await twoUsers(browser, baseURL);
    try {
      await inviteAndAccept(page, member.page, "Equipo e2e ranking", MEMBER, "Atleta Dos");
      await gotoReady(page, `/equipos/${teamId}`);
      await openTeamTab(page, "Ranking");

      // Nobody has linked a session yet: the seeded personal history alone does not count.
      const ranking = page.getByRole("region", { name: "Ranking del equipo" });
      await expect(ranking.getByRole("status")).toHaveText("Nadie tiene sesiones completas vinculadas con estos filtros.");
      await linkHistoryToTeam(teamId, ["demo-atleta", "demo-atleta2"]);
      await gotoReady(page, `/equipos/${teamId}`);
      await openTeamTab(page, "Ranking");

      const items = ranking.getByRole("list", { name: "Ranking del equipo" }).locator(":scope > li");
      const filter = (group: string, option: string) =>
        ranking.getByRole("group", { name: group }).getByRole("button", { name: option, exact: true }).click();

      // Seeded history: Atleta Demo peaks at 213 (Bronce) and 186 (Plata), Atleta Dos at 139 (Bronce).
      await expect(items).toHaveCount(2);
      await expect(items.nth(0)).toContainText("Atleta Demo");
      await expect(items.nth(0)).toContainText("213 reps");
      await expect(items.nth(0)).toContainText("Bronce · Hombre");
      await expect(items.nth(1)).toContainText("Atleta Dos");
      await expect(items.nth(1)).toContainText("139 reps");
      await expect(items.nth(1)).toContainText("Bronce · Mujer");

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

      // The member sees the same ranking.
      await gotoReady(member.page, `/equipos/${teamId}`);
      await openTeamTab(member.page, "Ranking");
      await expect(
        member.page.getByRole("region", { name: "Ranking del equipo" }).getByRole("list", { name: "Ranking del equipo" }).locator(":scope > li"),
      ).toHaveCount(2);

    } finally {
      await member.close();
    }
  });
});
