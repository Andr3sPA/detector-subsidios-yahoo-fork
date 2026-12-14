import { expect, it } from "vitest";
import { inventoryRuralSupport } from "../../src/services/sources/rural-support-inventory";

it("detecta convocatorias territoriales de la ANT y reconoce enlaces ya curados", async () => {
  const result = await inventoryRuralSupport("ant", async () => `
    <a href="/prensa/noticias/ant-abrio-convocatoria-para-organizaciones-campesinas-de-sucre" class="link-news">
      Abrió convocatoria para organizaciones campesinas
    </a>
    <a href="/prensa/noticias/semana-del-suelo" class="link-news">Semana del suelo</a>
  `);
  expect(result.inspected).toBe(2);
  expect(result.candidates).toEqual([{
    url: "https://www.ant.gov.co/prensa/noticias/ant-abrio-convocatoria-para-organizaciones-campesinas-de-sucre",
    inCatalog: true,
  }]);
});

it("usa el resumen de FINAGRO para detectar siglas y conservar avisos de cierre para revisión", async () => {
  const path = "/transparencia-y-acceso-informacion-publica/normativa/circulares/circular-externa-140-de-2026";
  const result = await inventoryRuralSupport("finagro", async () => `
    <article><a href="${path}" rel="bookmark">Circular Externa 140 de 2026</a>
    <p>Cierre de la <strong>Bolsa 1 ICR</strong>.</p></article>
  `);
  expect(result).toEqual({
    inspected: 1,
    candidates: [{ url: `https://www.finagro.com.co${path}`, inCatalog: false }],
  });
});

it("reporta como error una respuesta sin el listado esperado", async () => {
  await expect(inventoryRuralSupport("finagro", async () => "<main>Error</main>"))
    .rejects.toThrow("No se reconocieron entradas");
});
