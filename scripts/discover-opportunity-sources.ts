import { discoverOpportunitySourceCandidates } from "../src/services/sources/opportunity-discovery";

async function main() {
  const { candidates, skipped, searches } = await discoverOpportunitySourceCandidates();
  console.log("Catálogo Socrata · solo metadatos públicos; no consulta filas de datos ni verifica convocatorias.");
  console.log("Cada resultado requiere revisión humana de la edición, fechas, requisitos, licencia y ausencia de PII.");
  console.log("ID\tNombre\tEntidad\tLicencia\tURL oficial");
  for (const candidate of candidates) {
    console.log([
      candidate.id,
      candidate.name,
      candidate.attribution ?? "Entidad no declarada",
      candidate.license,
      candidate.url,
    ].join("\t"));
  }
  console.log(`Búsquedas: ${searches}; datasets con licencia reconocida y sin indicadores de PII: ${candidates.length}; omitidos: ${skipped}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falló la búsqueda acotada del catálogo Socrata.");
  process.exitCode = 1;
});
