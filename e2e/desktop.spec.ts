import { expect, test } from "@playwright/test";
import { gotoReady, logSession, signIn } from "./helpers";

// Runs in the "desktop" project (1440x900): persistent sidebar, no drawer.
test.describe("desktop layout", () => {
  test("pages carry security headers", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-powered-by"]).toBeUndefined();
  });

  test("home explains the challenge and links to the official events calendar", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(
      page.getByRole("heading", { name: "¿Qué es el IFBB Fitness Challenge?" }),
    ).toBeVisible();
    for (const level of ["Oro", "Plata", "Bronce"]) {
      await expect(page.getByRole("listitem").filter({ hasText: level }).first()).toBeVisible();
    }
    const events = page.getByRole("link", { name: /Calendario de eventos/ });
    await expect(events).toHaveAttribute("href", "https://ifbbfitnesschallenge.com/events/list/");
    await expect(events).toHaveAttribute("target", "_blank");
    await expect(events).toHaveAttribute("rel", /noopener/);
  });

  test("home explains how it works and invites you to log a session", async ({ page }) => {
    await gotoReady(page, "/");
    await expect(page.getByRole("heading", { name: "Cómo funciona" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Enlaces oficiales IFBB y calendario" })).toBeVisible();
    const cta = page.getByRole("region", { name: "¿Listo para entrenar?" }).getByRole("link", { name: "+ Registrar sesión" });
    await expect(cta).toHaveAttribute("href", "/registrar");
  });

  test("home shows credited Unsplash photos that load through next/image", async ({ page }) => {
    await gotoReady(page, "/");
    const hero = page.getByRole("img", { name: /kettlebell/ });
    await expect(hero).toBeVisible();
    await expect(hero).toHaveAttribute("src", /^\/_next\/image\?url=https%3A%2F%2Fimages\.unsplash\.com%2F/);
    await expect
      .poll(() => hero.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 20_000 })
      .toBe(true);

    const gallery = page.getByRole("region", { name: "El entrenamiento en imágenes" });
    await gallery.scrollIntoViewIfNeeded();
    for (const img of await gallery.getByRole("img").all()) {
      await expect(img).toHaveAttribute("loading", "lazy");
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 20_000 }).toBe(true);
    }

    const credits = page.getByRole("link", { name: "Unsplash", exact: true });
    await expect(credits).toHaveCount(4);
    await expect(page.getByRole("link", { name: "Alonso Reyes" })).toHaveAttribute("href", "https://unsplash.com/@alonsoreyes");
  });

  test("home shows no personal stats for a signed-in user", async ({ page }) => {
    await signIn(page, "atleta@demo.local");
    await logSession(page, "e2e-home-no-stats");
    await gotoReady(page, "/");
    await expect(page.getByRole("heading", { name: "¿Qué es el IFBB Fitness Challenge?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Progreso" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Mejores marcas" })).toHaveCount(0);
    await expect(page.getByRole("img", { name: /Gráfica de repeticiones/ })).toHaveCount(0);
    await expect(page.getByText(/\d+ reps/)).toHaveCount(0);
    await expect(page.getByText("Sin cuenta: tus datos se guardan en este navegador.")).toHaveCount(0);
  });

  test("shows a persistent sidebar and no hamburger button", async ({ page }) => {
    await gotoReady(page, "/");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "Abrir menú" })).toBeHidden();
    // Import/export are gone from the product.
    await expect(page.getByRole("link", { name: /exportar|importar/i })).toHaveCount(0);
  });

  test("navigates through the sidebar", async ({ page }) => {
    await gotoReady(page, "/");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });

    for (const [name, url, title] of [
      ["Registrar sesión", /\/registrar$/, "Registrar sesión"],
      ["Historial", /\/historial$/, "Historial"],
      ["Perfil", /\/perfil$/, "Perfil"],
      ["Inicio", /\/$/, "IFBB Fitness Challenge"],
    ] as const) {
      await sidebar.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(sidebar.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    }
  });

  test("guest sees the account actions at the bottom of the sidebar", async ({ page }) => {
    await gotoReady(page, "/");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });
    await expect(sidebar.getByRole("link", { name: "Crear cuenta" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Ingresar" })).toBeVisible();
  });

  test("signed-in user logs a session and sees the progress above it in Historial", async ({ page }) => {
    await signIn(page, "atleta@demo.local");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });
    await expect(sidebar.getByText("atleta@demo.local")).toBeVisible();

    // Saving lands on Historial: progress summary first, then the session list.
    await logSession(page, "e2e-desktop-session");
    await expect(page).toHaveURL(/\/historial$/);
    await expect(page.getByRole("heading", { name: "Progreso" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mejores marcas" })).toBeVisible();
    await expect(page.getByText("66 reps").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "+ Registrar sesión" }).filter({ visible: true })).toBeVisible();

    // The newest session starts open with its 6 stations in a grid.
    // Next keeps the previous route mounted but hidden, so only count visible matches.
    await expect(page.getByText("e2e-desktop-session").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("66", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  });

  test("progress chart fills its card and shows a tooltip on hover", async ({ page }) => {
    await signIn(page, "atleta@demo.local");
    await gotoReady(page, "/historial");
    const chart = page.getByRole("img", { name: /Gráfica de repeticiones totales/ });
    await expect(chart).toBeVisible();
    const box = await chart.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(900);

    await chart.hover({ position: { x: box!.width / 2, y: box!.height / 2 } });
    await expect(page.locator(".chart-tip[data-visible='true']").first()).toBeVisible();
  });

  test("marks competitions with a medal on the progress charts", async ({ page }) => {
    await logSession(page, "e2e-training");
    const chart = page.getByRole("img", { name: /Gráfica de repeticiones totales/ });
    await expect(chart).toBeVisible();
    await expect(chart.getByTestId("chart-medal")).toHaveCount(0);

    await logSession(page, "e2e-competition", "competition");
    await expect(chart.getByTestId("chart-medal")).toHaveCount(1);
    await chart.press("ArrowLeft");
    await expect(page.locator(".chart-tip[data-visible='true']")).toContainText("Competencia");
  });
});

test.describe("admin panel (RF-20 to RF-23)", () => {
  test("a guest is sent to sign in and a competitor is refused", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/ingresar$/);

    await signIn(page, "atleta@demo.local");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });
    await expect(sidebar.getByRole("link", { name: "Administración" })).toHaveCount(0);

    await page.goto("/admin");
    await expect(page.getByText("This page could not be found.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Administración" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Editar / })).toHaveCount(0);
  });

  test("an admin edits an exercise weight and sees it in the catalog", async ({ page }) => {
    await signIn(page, "admin@demo.local");
    const sidebar = page.getByRole("navigation", { name: "Menú principal" });
    await sidebar.getByRole("link", { name: "Administración" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();

    const row = page.getByRole("listitem").filter({ hasText: "Kettlebell squat and pull" });
    const edit = async (menWeight: string) => {
      await row.getByRole("button", { name: "Editar Kettlebell squat and pull" }).click();
      await row.getByLabel("Peso hombres (kg)").fill(menWeight);
      await row.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(page.getByText("Ejercicio actualizado")).toBeVisible();
      await expect(row.getByText(`Hombres: ${menWeight} kg`)).toBeVisible();
    };

    await edit("34");
    // The admin is male, category Oro: the new weight shows up for new sessions.
    await gotoReady(page, "/registrar");
    await expect(page.getByText("34 kg").first()).toBeVisible();

    // Put the seed back so the other tests keep their numbers.
    await gotoReady(page, "/admin");
    await edit("32");
    await gotoReady(page, "/registrar");
    await expect(page.getByText("32 kg").first()).toBeVisible();
  });

  test("an admin adds an exercise photo with credit that shows in the session form, and rejects http", async ({
    page,
  }) => {
    await signIn(page, "admin@demo.local");
    await gotoReady(page, "/admin");
    const row = page.getByRole("listitem").filter({ hasText: "Kettlebell squat and pull" });
    const open = () => row.getByRole("button", { name: "Editar Kettlebell squat and pull" }).click();

    await open();
    await row.getByLabel("Foto (URL https, opcional)").fill("http://example.com/kb.jpg");
    await row.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(row.getByText("La foto debe ser una URL que empiece por https://.")).toBeVisible();

    await row.getByLabel("Foto (URL https, opcional)").fill("https://example.com/kb.jpg");
    await row.getByLabel("Crédito de la foto (opcional)").fill("Foto de Ana");
    await row.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Ejercicio actualizado")).toBeVisible();

    await gotoReady(page, "/registrar");
    const photo = page.locator('img[src="https://example.com/kb.jpg"]');
    await expect(photo).toHaveAttribute("alt", "Kettlebell squat and pull");
    await expect(photo).toHaveAttribute("loading", "lazy");
    await expect(page.getByText("Foto de Ana")).toBeVisible();

    // Put the seed back: no photo.
    await gotoReady(page, "/admin");
    await open();
    await row.getByLabel("Foto (URL https, opcional)").fill("");
    await row.getByLabel("Crédito de la foto (opcional)").fill("");
    await row.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Ejercicio actualizado")).toBeVisible();
    await gotoReady(page, "/registrar");
    await expect(page.locator("main img")).toHaveCount(0);
  });

  test("the last admin cannot be revoked", async ({ page }) => {
    await signIn(page, "admin@demo.local");
    await gotoReady(page, "/admin");
    await expect(page.getByRole("button", { name: "Quitar administrador a Admin Demo" })).toBeDisabled();
  });
});
