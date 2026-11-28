import { expect, test } from "@playwright/test";

test("el directorio indica que aún no hay programas verificados", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
  await page.getByRole("link", { name: "Ver directorio" }).click();
  await expect(page).toHaveURL(/\/beneficios$/, { timeout: 15000 });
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

test("el directorio conserva y limpia los filtros de búsqueda", async ({ page }) => {
  await page.goto("/beneficios");
  await page.getByLabel("Programa, entidad o edición").fill("SENA");
  await page.getByRole("combobox", { name: "Estado", exact: true }).selectOption("closed");
  await page.getByRole("combobox", { name: "Tipo de beneficio" }).selectOption("financing");
  await page.getByRole("combobox", { name: "Tema", exact: true }).selectOption("emprendimiento");
  await page.getByRole("combobox", { name: "Cobertura", exact: true }).selectOption("el-penol");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/\/beneficios\?q=SENA&estado=closed&tipo=financing&tema=emprendimiento&territorio=el-penol$/);
  await expect(page.getByText("No hay resultados para estos filtros.")).toBeVisible();
  await page.getByRole("link", { name: "Limpiar filtros" }).click();
  await expect(page.getByLabel("Programa, entidad o edición")).toHaveValue("");
});

test("el explorador abre el directorio filtrado por municipio", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Territorios", exact: true }).click();
  await page.getByRole("link", { name: "Ver municipios de Antioquia" }).click();
  await expect(page.getByRole("heading", { name: "Municipios de Antioquia" })).toBeVisible();
  await page.getByRole("link", { name: "Ver convocatorias de El Peñol" }).click();
  await expect(page).toHaveURL(/\/beneficios\?territorio=el-penol$/);
  await expect(page.getByRole("combobox", { name: "Cobertura" })).toHaveValue("el-penol");
});

test("el calendario permite cambiar de mes", async ({ page }) => {
  await page.goto("/calendario?mes=2026-11");
  await expect(page.getByRole("heading", { name: "noviembre de 2026" })).toBeVisible();
  await page.getByRole("link", { name: "Mes anterior" }).click();
  await expect(page.getByRole("heading", { name: "octubre de 2026" })).toBeVisible();
});

test("el explorador ofrece el filtro de cobertura nacional", async ({ page }) => {
  await page.goto("/departamentos");
  await page.getByRole("link", { name: "Ver convocatorias de cobertura nacional" }).click();
  await expect(page).toHaveURL(/\/beneficios\?territorio=nacional$/);
  await expect(page.getByRole("combobox", { name: "Cobertura" })).toHaveValue("nacional");
});
