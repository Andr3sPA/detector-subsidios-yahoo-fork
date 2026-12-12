const directoryTitle = "Directorio de beneficios";
const directoryUnavailable = "El directorio no está disponible en este momento.";
const acceptingPath = "/beneficios?estado=accepting";

const routes = [
  ["/", "Detector de Subsidios Colombia"],
  ["/beneficios", directoryTitle, directoryUnavailable],
  [acceptingPath, directoryTitle, directoryUnavailable],
  ["/calendario", "Calendario de oportunidades", "El calendario no está disponible en este momento."],
  ["/asistente", "Asistente de beneficios"],
];

function hasOfficialSourceLink(html) {
  const href = html.match(/<a\b[^>]*\bhref="([^"]+)"[^>]*>Ver fuente oficial<\/a>/)?.[1];
  const url = URL.parse(href ?? "");
  return url?.protocol === "https:" && !url.username && !url.password && !url.port;
}

function readOrigin(value) {
  const url = URL.parse(value ?? "");
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password
    || url.pathname !== "/" || url.search || url.hash) return null;
  return url.origin;
}

const origin = readOrigin(process.argv[2]);
const requireHistory = process.argv.slice(3).includes("--require-history");
const reportTiming = process.argv.slice(3).includes("--timing");
if (!origin) {
  console.error("Indica el origen de la aplicación. Ejemplo: npm run app:check -- http://localhost:3000");
  process.exitCode = 1;
} else {
  for (const [path, title, unavailable] of routes) {
    try {
      const startedAt = performance.now();
      const response = await fetch(new URL(path, origin), {
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
      const headersAt = performance.now();
      if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) {
        await response.body?.cancel();
        throw new Error(`HTTP ${response.status} o respuesta no HTML`);
      }

      const html = await response.text();
      const bodyAt = performance.now();
      if (!html.includes(`<title>${title}${path === "/" ? "" : " | Detector de Subsidios Colombia"}</title>`)) {
        throw new Error("título inesperado");
      }
      if (unavailable && html.includes(unavailable)) throw new Error("la página informa que los datos están indisponibles");
      if (path === acceptingPath && !html.includes('aria-label="Quitar filtro: Abiertas o con cierre hoy"')) {
        throw new Error("el directorio no muestra el filtro de inscripciones aplicado");
      }
      if (title === "Ficha de convocatoria") {
        if (!hasOfficialSourceLink(html)) throw new Error("la ficha no muestra un enlace HTTPS a su fuente oficial");
        if (requireHistory && !html.includes('id="round-history-heading"')) {
          throw new Error("la ficha no muestra la sección de historial público");
        }
      }
      if (path === "/beneficios") {
        const detail = html.match(/href="(\/beneficios\/[a-z0-9._%-]+\/[a-z0-9._%-]+)"/i)?.[1];
        if (detail && new URL(detail, origin).pathname === detail) {
          routes.push([detail, "Ficha de convocatoria", "Ficha no disponible"]);
        } else {
          console.error("/beneficios · el directorio no enlaza ninguna ficha para comprobar");
          process.exitCode = 1;
        }
      }
      console.log(`${path} · disponible`);
      if (reportTiming) {
        console.log(`${path} · cabeceras ${(headersAt - startedAt).toFixed(1)} ms · total ${(bodyAt - startedAt).toFixed(1)} ms · HTML ${Buffer.byteLength(html)} B sin comprimir`);
      }
    } catch (error) {
      console.error(`${path} · ${error instanceof Error ? error.message : "comprobación fallida"}`);
      process.exitCode = 1;
    }
  }
}
