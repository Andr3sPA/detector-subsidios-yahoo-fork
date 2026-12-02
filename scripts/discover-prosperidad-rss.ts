import { fetchProsperidadSocialRss } from "../src/services/sources/prosperidad-rss";

async function main() {
  const { candidates, skippedItems } = await fetchProsperidadSocialRss();
  console.log("Prosperidad Social · RSS consultado una vez; todos los enlaces requieren revisión humana.");
  console.log("La señal de revisión no confirma convocatoria abierta; verifica cada publicación en su página oficial.");
  console.log("Fecha RSS\tURL oficial\tSeñal");

  for (const candidate of candidates) {
    const signal = candidate.reviewSignal === "likely-payment-or-service-notice"
      ? "posible pago/consulta/servicio (no convocatoria confirmada)"
      : "sin señal específica; revisar manualmente";
    console.log(`${candidate.publishedAt}\t${candidate.url}\t${signal}`);
  }

  console.log(`Candidatos mostrados: ${candidates.length}; elementos omitidos: ${skippedItems}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falló la lectura única del RSS oficial.");
  process.exitCode = 1;
});
