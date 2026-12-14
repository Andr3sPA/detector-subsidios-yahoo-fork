import { inventoryRuralSupport } from "../src/services/sources/rural-support-inventory";

async function main() {
  console.log("Los resultados son avisos para revisar. Pueden anunciar aperturas, cambios o cierres.");
  for (const source of ["ant", "finagro"] as const) {
    console.log(`\n## ${source.toUpperCase()}\n`);
    try {
      const { inspected, candidates } = await inventoryRuralSupport(source);
      console.log(`Entradas inspeccionadas: ${inspected}. Enlaces con señales de apoyo: ${candidates.length}.\n`);
      for (const { url, inCatalog } of candidates) {
        console.log(`- ${inCatalog ? "En el catálogo curado" : "Por revisar"} · <${url}>`);
      }
    } catch (error) {
      console.log(`Consulta incompleta para ${source.toUpperCase()}.`);
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
  }
}

void main();
