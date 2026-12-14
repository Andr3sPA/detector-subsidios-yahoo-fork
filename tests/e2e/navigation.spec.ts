import { expect, test } from "@playwright/test";

test("el directorio indica que aún no hay programas verificados", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es-CO");
  await page.getByRole("link", { name: "Ver directorio" }).click();
  await expect(page).toHaveURL(/\/beneficios$/, { timeout: 15000 });
  await expect(page.getByRole("heading", { name: "Directorio de beneficios" })).toBeVisible();
  const skip = page.getByRole("link", { name: "Ir a los resultados" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/beneficios#resultados$/);
  await expect(page.getByRole("region", { name: "Resultados" })).toBeFocused();
  await expect(page.getByText("Aún no hay programas verificados")).toBeVisible();
});

test("el enlace global para saltar al contenido enfoca el área principal", async ({ page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenido$/);
  await expect(page.getByRole("main")).toBeFocused();
});

test("la portada explica el alcance parcial y enlaza las ediciones por estado", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/El catálogo es parcial/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver oportunidades abiertas" }))
    .toHaveAttribute("href", "/beneficios?estado=accepting#resultados");
  await expect(page.getByRole("link", { name: "Ver próximas aperturas" }))
    .toHaveAttribute("href", "/beneficios?estado=scheduled#resultados");
  await expect(page.getByRole("link", { name: "Ver cierres recientes" }))
    .toHaveAttribute("href", "/beneficios?estado=closed&orden=deadline_desc#resultados");
  await expect(page.getByRole("link", { name: "Ver todo el directorio" }))
    .toHaveAttribute("href", "/beneficios#resultados");
});

test("el directorio muestra conteos y mantiene separadas las ediciones cerradas recientes", async ({ page }) => {
  await page.goto("/beneficios");
  await expect(page.getByRole("navigation", { name: "Explorar oportunidades por estado" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cerradas · 30 días/ })).toHaveAttribute(
    "href",
    "/beneficios?estado=recently_closed&orden=deadline_desc#resultados",
  );
  await expect(page.getByRole("option", { name: "Cerradas en los últimos 30 días" })).toHaveCount(1);
  await expect(page.getByText(/No disponibles para postular/)).toBeVisible();
});

test("la paginación del directorio conserva los filtros y lleva a resultados", async ({ page }) => {
  await page.goto("/beneficios?tema=vivienda&territorio=meta&pagina=3");
  const pagination = page.getByRole("navigation", { name: "Páginas del directorio" });
  await pagination.getByRole("link", { name: "Anterior" }).click();
  await expect(page).toHaveURL(/tema=vivienda&territorio=meta&pagina=2#resultados$/);
  await expect(page.getByRole("heading", { name: "Resultados" })).toBeInViewport();
  await pagination.getByRole("link", { name: "Anterior" }).click();
  await expect(page).toHaveURL(/tema=vivienda&territorio=meta#resultados$/);
  await expect(page.getByText("No hay resultados para estos filtros.")).toBeVisible();
});

test("el directorio permite ver abiertas o con cierre hoy con los filtros actuales", async ({ page }) => {
  await page.goto("/beneficios?tema=vivienda&territorio=meta&pagina=3");
  const shortcut = page.getByRole("link", { name: "Ver abiertas o con cierre hoy" });
  await shortcut.click();
  await expect(page).toHaveURL(/\/beneficios\?estado=accepting&tema=vivienda&territorio=meta#resultados$/);
  await expect(page.getByRole("combobox", { name: "Estado", exact: true })).toHaveValue("accepting");
  await expect(page.getByRole("link", { name: "Quitar filtro: Abiertas o con cierre hoy" })).toBeVisible();
  await expect(shortcut).toHaveCount(0);
  await page.goto("/");
  await page.getByRole("link", { name: "Ver abiertas o con cierre hoy" }).click();
  await expect(page).toHaveURL(/\/beneficios\?estado=accepting#resultados$/);
  await expect(page.getByRole("heading", { name: "Resultados", exact: true })).toBeInViewport();
});

test("la navegación pública abre el asistente y el calendario", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Asistente", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Asistente de beneficios" })).toBeVisible();
  await page.getByRole("link", { name: "Calendario", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Calendario de oportunidades" })).toBeVisible();
});

test("la navegación y el progreso del asistente son utilizables en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/asistente");

  const navigation = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(navigation).toBeVisible();
  for (const link of await navigation.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  }
  const overflowingElements = await page.locator("html").evaluate((root) =>
    Array.from(root.querySelectorAll("*"))
      .filter((element) => element.getBoundingClientRect().right > window.innerWidth)
      .map((element) => ({
        tag: element.tagName,
        className: typeof element.className === "string" ? element.className : "",
        text: element.textContent?.trim().slice(0, 60),
        right: element.getBoundingClientRect().right,
      })),
  );
  expect(overflowingElements).toEqual([]);

  const progress = page.getByRole("progressbar", { name: /0 de 3 preguntas respondidas/ });
  await expect(progress).toHaveAttribute("value", "0");
  await page.getByRole("combobox", { name: /Resides en Bogotá/ }).selectOption("yes");
  await expect(page.getByRole("progressbar", { name: /1 de 3 preguntas respondidas/ })).toHaveAttribute("value", "1");
  await page.getByRole("button", { name: "Revisar respuestas" }).click();
  await expect(page.getByText("Requisito omitido.").first()).toBeVisible();
});

test("el asistente revisa respuestas opcionales en la página y las borra al cambiar de convocatoria", async ({ page }) => {
  await page.goto("/asistente");
  const submissions: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname !== "/asistente") return;
    const frameworkPrefetch = request.method() === "GET" && request.postData() === null
      && url.searchParams.size === 1 && url.searchParams.has("_rsc");
    if (!frameworkPrefetch) submissions.push(request.url());
  });
  const review = page.getByRole("button", { name: "Revisar respuestas" });
  await review.click();
  await expect(page.getByRole("heading", { name: "Te quedan requisitos por verificar" })).toBeVisible();

  const residency = page.getByRole("combobox", { name: /Resides en Bogotá/ });
  await residency.selectOption("no");
  await review.click();
  await expect(page.getByRole("heading", { name: "Hay requisitos que no cumples" })).toBeVisible();

  await residency.selectOption("yes");
  await page.getByRole("combobox", { name: /título de bachiller/ }).selectOption("yes");
  await page.getByRole("combobox", { name: /18 años cumplidos/ }).selectOption("yes");
  await review.click();
  await expect(page.getByRole("heading", { name: "Cumples los requisitos consultados" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver ficha y requisitos oficiales" })).toHaveAttribute("href", "/beneficios/talento-capital-formacion/10.1");

  const program = page.getByRole("combobox", { name: "Convocatoria", exact: true });
  await program.selectOption({ label: "Fondo Emprender 168 · Volver a Crecer" });
  await expect(page.getByRole("link", { name: "Ver ficha y requisitos oficiales" })).toHaveAttribute("href", "/beneficios/fondo-emprender-sena/168-2026");
  await program.selectOption({ label: "Talento Capital Formación 10.1" });
  await expect(residency).toHaveValue("");
  await expect(page).toHaveURL(/\/asistente$/);
  expect(submissions).toEqual([]);
});

test("los enlaces directos del asistente abren la convocatoria correspondiente", async ({ page }) => {
  await page.goto("/asistente/volver-a-crecer-168");
  const program = page.getByRole("combobox", { name: "Convocatoria", exact: true });
  await expect(program.locator("option:checked")).toHaveText("Fondo Emprender 168 · Volver a Crecer");
  await expect(page.getByRole("combobox", { name: /formalmente constituido/ })).toBeVisible();

  await page.goto("/asistente/talento-capital-10-1");
  await expect(program.locator("option:checked")).toHaveText("Talento Capital Formación 10.1");
  await expect(page.getByRole("combobox", { name: /Resides en Bogotá/ })).toHaveValue("");
  await page.goto("/asistente/mi-casa-segura-2026-2");
  await expect(program.locator("option:checked")).toHaveText("Mi Casa Segura 2026-2 · Meta");
  await expect(page.getByRole("combobox", { name: /subsidio familiar de vivienda/ })).toBeVisible();
  expect((await page.request.get("/asistente/convocatoria-desconocida")).status()).toBe(404);
});

test("una ficha devuelve HTTP 500 cuando falta la configuración de base", async ({ request }) => {
  const response = await request.get("/beneficios/edicion-desconocida/edicion-desconocida");
  expect(response.status()).toBe(500);
});

test("el asistente revisa los requisitos básicos de Mi Casa Segura sin enviar respuestas", async ({ page }) => {
  await page.goto("/asistente/mi-casa-segura-2026-2");
  const submissions: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/asistente")) return;
    const frameworkPayload = request.method() === "GET" && request.postData() === null
      && url.searchParams.has("_rsc");
    if (!frameworkPayload) submissions.push(request.url());
  });
  const household = page.getByRole("combobox", { name: /subsidio familiar de vivienda/ });
  const project = page.getByRole("combobox", { name: /proyecto habilitado en Villavicencio/ });
  const review = page.getByRole("button", { name: "Revisar respuestas" });
  await review.click();
  await expect(page.getByRole("heading", { name: "Te quedan requisitos por verificar" })).toBeVisible();

  await household.selectOption("yes");
  await project.selectOption("yes");
  await review.click();
  await expect(page.getByRole("heading", { name: "Cumples los requisitos consultados" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver ficha y requisitos oficiales" }))
    .toHaveAttribute("href", "/beneficios/mi-casa-segura-meta/2026-2");

  await household.selectOption("no");
  await review.click();
  await expect(page.getByRole("heading", { name: "Hay requisitos que no cumples" })).toBeVisible();

  await household.selectOption("contradictory");
  await review.click();
  await expect(page.getByRole("heading", { name: "Hay respuestas contradictorias" })).toBeVisible();
  await expect(page.getByText(/Información contradictoria/).first()).toBeVisible();
  expect(submissions).toEqual([]);
});

test("la sección de fuentes dirige a las entidades responsables", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Fuentes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fuentes oficiales" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Renta Joven" })).toHaveAttribute(
    "href", "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  );
  await expect(page.getByRole("link", { name: "Fondo Emprender", exact: true })).toHaveAttribute(
    "href", "https://www.sena.edu.co/empleabilidad/fondo-emprender",
  );
  await expect(page.getByText(/consulta solo metadatos de hasta siete búsquedas acotadas/)).toBeVisible();
  await expect(page.getByText(/No lee filas de datasets, no guarda resultados ni agrega convocatorias/)).toBeVisible();
});

test("la guía rural explica el incentivo ICR y enlaza su disponibilidad oficial", async ({ page }) => {
  await page.goto("/transferencias");
  const rural = page.getByRole("region", { name: "Alimentación y apoyo rural" });
  const card = rural.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Incentivo a la Capitalización Rural (ICR)" }),
  });
  await expect(card.getByText(/se abona al saldo del crédito/)).toBeVisible();
  await expect(card.getByText(/disponibilidad de la bolsa nacional está por confirmar/)).toBeVisible();
  await expect(card.getByRole("link", { name: "Consultar disponibilidad de recursos del ICR" }))
    .toHaveAttribute("href", "https://www.finagro.com.co/estadisticas/ejecucion-icr");
});

test("la sección de fuentes ofrece revisión técnica de solo lectura", async ({ page }) => {
  await page.goto("/fuentes");
  await page.getByRole("link", { name: "Revisar señales técnicas de fuentes" }).click();
  await expect(page.getByRole("heading", { name: "Revisión de señales de fuentes" })).toBeVisible();
  await expect(page.getByText(/Esta vista de solo lectura/)).toBeVisible();
  await expect(page.getByText(/La cola no está disponible en este entorno/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Propuestas de oportunidades sin verificar" })).toBeVisible();
  await expect(page.getByText("La cola de propuestas no está disponible en este entorno.")).toBeVisible();
  await expect(page.getByText(/Esta página no permite cerrar señales ni modificar el catálogo/)).toBeVisible();
  await expect(page.getByRole("link", { name: "workflow restringido de revisión en GitHub Actions" }))
    .toHaveAttribute("href", "https://github.com/Andr3sPA/detector_subsidios/actions/workflows/source-sync.yml");
});

test("el directorio conserva y limpia los filtros de búsqueda", async ({ page }) => {
  await page.goto("/beneficios");
  await page.getByLabel("Programa, entidad, edición o población").fill("SENA");
  await page.getByRole("combobox", { name: "Estado", exact: true }).selectOption("closed");
  await page.getByRole("combobox", { name: "Tipo de beneficio" }).selectOption("financing");
  await page.getByRole("combobox", { name: "Tema", exact: true }).selectOption("emprendimiento");
  await page.getByRole("combobox", { name: "Cobertura", exact: true }).selectOption("el-penol");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/\/beneficios\?q=SENA&estado=closed&tipo=financing&orden=&tema=emprendimiento&territorio=el-penol&fecha_desde=&fecha_hasta=#resultados$/);
  await expect(page.getByRole("heading", { name: "Resultados", exact: true })).toBeInViewport();
  await expect(page.getByText("No hay resultados para estos filtros.")).toBeVisible();
  const activeFilters = page.getByRole("list", { name: "Filtros aplicados" });
  await page.getByRole("link", { name: "Ajustar filtros" }).click();
  await expect(page).toHaveURL(/fecha_hasta=#filtros$/);
  await expect(page.getByRole("form", { name: "Filtros del directorio" })).toBeFocused();
  await activeFilters.getByRole("link", { name: "Quitar filtro: Búsqueda: SENA" }).click();
  await expect(page).toHaveURL(/\/beneficios\?estado=closed&tipo=financing&tema=emprendimiento&territorio=el-penol#resultados$/);
  await expect(activeFilters.getByRole("link", { name: "Quitar filtro: Búsqueda: SENA" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Tema", exact: true })).toHaveValue("emprendimiento");
  await page.getByRole("link", { name: "Limpiar filtros" }).click();
  await expect(page.getByLabel("Programa, entidad, edición o población")).toHaveValue("");
  await expect(activeFilters).toHaveCount(0);
});

test("el directorio acepta y conserva un rango de fechas", async ({ page }) => {
  await page.goto("/beneficios");
  await page.getByLabel("Desde").fill("2026-11-01");
  await page.getByLabel("Hasta").fill("2026-12-31");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/fecha_desde=2026-11-01&fecha_hasta=2026-12-31#resultados$/);
  await expect(page.getByLabel("Desde", { exact: true })).toHaveValue("2026-11-01");
  await expect(page.getByLabel("Hasta", { exact: true })).toHaveValue("2026-12-31");
  await page.getByLabel("Desde", { exact: true }).fill("2027-01-01");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("La fecha «Desde» debe ser anterior o igual a «Hasta».")).toBeVisible();
  await page.getByRole("link", { name: "Quitar filtro: Desde 1 de enero de 2027" }).click();
  await expect(page.getByLabel("Hasta", { exact: true })).toHaveValue("2026-12-31");
  await expect(page.getByText("La fecha «Desde» debe ser anterior o igual a «Hasta».")).toHaveCount(0);
});

test("el directorio conserva el orden seleccionado en la URL", async ({ page }) => {
  await page.goto("/beneficios");
  await page.getByLabel("Ordenar por").selectOption("name");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/orden=name&tema=&territorio=&fecha_desde=&fecha_hasta=#resultados$/);
  await expect(page.getByLabel("Ordenar por")).toHaveValue("name");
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
  const filters = page.getByRole("form", { name: "Filtros del calendario" });
  await filters.getByRole("combobox", { name: "Tema" }).selectOption("educacion");
  await filters.getByRole("combobox", { name: "Cobertura" }).selectOption("bogota");
  await filters.getByRole("combobox", { name: "Tipo de fecha" }).selectOption("closing");
  await filters.getByRole("button", { name: "Filtrar fechas" }).click();
  await expect(page).toHaveURL(/mes=2026-11&tema=educacion&territorio=bogota&evento=closing$/);
  await page.getByRole("link", { name: "Mes anterior" }).click();
  await expect(page.getByRole("heading", { name: "octubre de 2026" })).toBeVisible();
  await expect(filters.getByRole("combobox", { name: "Tema" })).toHaveValue("educacion");
  await expect(filters.getByRole("combobox", { name: "Cobertura" })).toHaveValue("bogota");
  await expect(filters.getByRole("combobox", { name: "Tipo de fecha" })).toHaveValue("closing");
  await page.getByRole("link", { name: "Quitar filtro: Cierres" }).click();
  await expect(page).toHaveURL(/mes=2026-10&tema=educacion&territorio=bogota$/);
  await expect(filters.getByRole("combobox", { name: "Tipo de fecha" })).toHaveValue("");
  await filters.getByRole("link", { name: "Limpiar filtros" }).click();
  await expect(page).toHaveURL(/\/calendario\?mes=2026-10$/);
});

test("el directorio y el calendario conservan tema y cobertura al cambiar de vista", async ({ page }) => {
  await page.goto("/beneficios?q=Segura&estado=accepting&tema=vivienda&territorio=meta");
  const dates = page.getByRole("link", { name: "Ver fechas por tema y cobertura" });
  await expect(dates).toHaveAttribute("href", "/calendario?tema=vivienda&territorio=meta");
  await dates.click();
  await expect(page).toHaveURL(/\/calendario\?tema=vivienda&territorio=meta$/);
  await expect(page.getByRole("combobox", { name: "Tema" })).toHaveValue("vivienda");
  await expect(page.getByRole("combobox", { name: "Cobertura" })).toHaveValue("meta");
  await page.getByRole("link", { name: "Ver convocatorias por tema y cobertura" }).click();
  await expect(page).toHaveURL(/\/beneficios\?tema=vivienda&territorio=meta$/);
  await expect(page.getByRole("combobox", { name: "Tema" })).toHaveValue("vivienda");
  await expect(page.getByRole("combobox", { name: "Cobertura" })).toHaveValue("meta");
});

test("el explorador ofrece el filtro de cobertura nacional", async ({ page }) => {
  await page.goto("/departamentos");
  await page.getByRole("link", { name: "Ver convocatorias de cobertura nacional" }).click();
  await expect(page).toHaveURL(/\/beneficios\?territorio=nacional$/);
  await expect(page.getByRole("combobox", { name: "Cobertura" })).toHaveValue("nacional");
});
