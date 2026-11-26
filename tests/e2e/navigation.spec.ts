import { expect, test } from "@playwright/test";

test("el directorio indica que aún no hay programas verificados", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
  await page.getByRole("link", { name: "Ver directorio" }).click();
  await expect(page.getByRole("heading", { name: "Directorio de beneficios" })).toBeVisible();
  await expect(page.getByText("Aún no hay programas verificados")).toBeVisible();
});

test("la navegación pública abre el asistente y el calendario", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Asistente", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Asistente de beneficios" })).toBeVisible();
  await page.getByRole("link", { name: "Calendario", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Calendario de oportunidades" })).toBeVisible();
});

test("la sección de fuentes dirige a las entidades responsables", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Fuentes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fuentes oficiales" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Renta Joven" })).toHaveAttribute(
    "href", "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  );
  await expect(page.getByRole("link", { name: "Fondo Emprender" })).toHaveAttribute(
    "href", "https://www.sena.edu.co/empleabilidad/fondo-emprender",
  );
});
