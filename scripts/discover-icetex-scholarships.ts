import { icetexChinaRounds } from "../src/services/sources/icetex-china";
import { icetexInternationalAwardRounds } from "../src/services/sources/icetex-international-awards";
import { inventoryIcetexScholarships } from "../src/services/sources/official-page-discovery";

async function main() {
  const knownUrls = [...icetexChinaRounds, ...icetexInternationalAwardRounds].map(({ sourceUrl }) => sourceUrl);
  const entries = await inventoryIcetexScholarships(knownUrls);
  const knownCount = entries.filter(({ inCatalog }) => inCatalog).length;

  console.log("## Becas de ICETEX");
  console.log("");
  console.log(`Enlaces únicos: ${entries.length}. En el catálogo curado: ${knownCount}. Por revisar: ${entries.length - knownCount}.`);
  console.log("");
  console.log("Los enlaces por revisar requieren comprobar vigencia, condiciones y duplicados por edición.");
  console.log("");
  for (const { url, inCatalog } of entries) {
    console.log(`- ${inCatalog ? "En el catálogo curado" : "Por revisar"} · <${url}>`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falló la consulta del listado de ICETEX.");
  process.exitCode = 1;
});
