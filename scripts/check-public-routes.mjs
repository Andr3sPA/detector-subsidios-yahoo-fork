const directoryTitle = "Directorio de beneficios";
const directoryUnavailable = "El directorio no está disponible en este momento.";
const acceptingPath = "/beneficios?estado=accepting";
const calendarTitle = "Calendario de oportunidades";
const calendarUnavailable = "El calendario no está disponible en este momento.";

const routes = [
  ["/", "Detector de Subsidios Colombia"],
  ["/beneficios", directoryTitle, directoryUnavailable],
  [acceptingPath, directoryTitle, directoryUnavailable],
  ["/calendario", calendarTitle, calendarUnavailable],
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
const flags = process.argv.slice(3);
const requireHistory = flags.includes("--require-history");
const checkCalendarMonths = flags.includes("--calendar-months");
const expectedRoundFlags = flags.filter((flag) => flag === "--expect-round" || flag.startsWith("--expect-round="));
const expectedRounds = [...new Set(expectedRoundFlags.map((flag) => flag.slice("--expect-round=".length)))];
const sampleFlags = flags.filter((flag) => flag === "--samples" || flag.startsWith("--samples="));
const sampleFlag = sampleFlags[0];
const sampleCount = sampleFlag ? Number(sampleFlag.split("=")[1]) : 1;
const reportTiming = flags.includes("--timing") || Boolean(sampleFlag);

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

if (!origin) {
  console.error("Indica el origen de la aplicación. Ejemplo: npm run app:check -- http://localhost:3000");
  process.exitCode = 1;
} else if (sampleFlags.length > 1 || !Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 5) {
  console.error("Usa --samples=N una sola vez, con un entero entre 1 y 5.");
  process.exitCode = 1;
} else if (expectedRoundFlags.length > 10 || expectedRounds.some((round) =>
  !/^[a-z0-9][a-z0-9-]*\/[a-z0-9](?:[a-z0-9._-]|%[a-f0-9]{2})*$/i.test(round))) {
  console.error("Usa hasta diez opciones --expect-round=programa/edicion con los segmentos de la URL pública.");
  process.exitCode = 1;
} else {
  for (const round of expectedRounds) {
    routes.push([`/beneficios/${round}`, "Ficha de convocatoria", "Ficha no disponible"]);
  }
  for (const [path, title, unavailable, expectedMonth] of routes) {
    const timings = [];
    let completed = 0;
    for (let sample = 0; sample < sampleCount; sample++) {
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
        if (expectedMonth && !new RegExp(`<input\\b(?=[^>]*\\bname="mes")(?=[^>]*\\bvalue="${expectedMonth}")[^>]*>`).test(html)) {
          throw new Error(`el calendario no muestra el mes solicitado (${expectedMonth})`);
        }
        if (checkCalendarMonths && path === "/calendario" && sample === 0) {
          const links = [...html.matchAll(/<a\b[^>]*\shref="(\/calendario\?mes=([1-9]\d{3}-(?:0[1-9]|1[0-2])))"[^>]*>Mes (anterior|siguiente)<\/a>/g)];
          if (new Set(links.map(([, , , direction]) => direction)).size !== 2 || new Set(links.map(([, , month]) => month)).size !== 2) {
            throw new Error("faltan enlaces distintos a los meses anterior y siguiente");
          }
          for (const [, href, month] of links) routes.push([href, calendarTitle, calendarUnavailable, month]);
        }
        if (path === acceptingPath && !html.includes('aria-label="Quitar filtro: Abiertas o con cierre hoy"')) {
          throw new Error("el directorio no muestra el filtro de inscripciones aplicado");
        }
        if (title === "Ficha de convocatoria") {
          if (!hasOfficialSourceLink(html)) throw new Error("la ficha no muestra un enlace HTTPS a su fuente oficial");
          if (requireHistory && !html.includes('id="round-history-heading"')) {
            throw new Error("la ficha no muestra la sección de historial público");
          }
        }
        if (path === "/beneficios" && sample === 0) {
          const detail = html.match(/href="(\/beneficios\/[a-z0-9._%-]+\/[a-z0-9._%-]+)"/i)?.[1];
          if (detail && new URL(detail, origin).pathname === detail) {
            if (!routes.some(([route]) => route === detail)) {
              routes.push([detail, "Ficha de convocatoria", "Ficha no disponible"]);
            }
          } else {
            throw new Error("el directorio no enlaza ninguna ficha para comprobar");
          }
        }
        completed++;
        if (reportTiming) {
          timings.push({
            headers: headersAt - startedAt,
            total: bodyAt - startedAt,
            bytes: Buffer.byteLength(html),
            vercelCache: response.headers.get("x-vercel-cache"),
            ...(title === directoryTitle && {
              linkedRounds: new Set(Array.from(
                html.matchAll(/<a\b[^>]*\shref="(\/beneficios\/[a-z0-9._%-]+\/[a-z0-9._%-]+)"/gi),
                ([, href]) => href,
              )).size,
            }),
          });
        }
      } catch (error) {
        console.error(`${path} · ${error instanceof Error ? error.message : "comprobación fallida"}`);
        process.exitCode = 1;
        break;
      }
    }
    if (completed === sampleCount) console.log(`${path} · disponible`);
    if (reportTiming && timings.length === sampleCount) {
      const total = timings.map(({ total }) => total);
      const bytes = timings.map(({ bytes }) => bytes);
      const size = Math.min(...bytes) === Math.max(...bytes) ? bytes[0] : `${Math.min(...bytes)}–${Math.max(...bytes)}`;
      console.log(`${path} · cabeceras ${median(timings.map(({ headers }) => headers)).toFixed(1)} ms · total ${median(total).toFixed(1)} ms · HTML ${size} B sin comprimir`);
      if (sampleCount > 1) console.log(`${path} · ${sampleCount} muestras · total inicial ${total[0].toFixed(1)} ms · rango ${Math.min(...total).toFixed(1)}–${Math.max(...total).toFixed(1)} ms`);
      if (title === directoryTitle) {
        console.log(`${path} · ediciones enlazadas por muestra: ${timings.map(({ linkedRounds }) => linkedRounds).join(", ")}`);
      }
      if (timings.some(({ vercelCache }) => vercelCache)) {
        console.log(`${path} · caché HTTP de Vercel por muestra: ${timings.map(({ vercelCache }) => vercelCache ?? "sin cabecera").join(", ")}`);
      }
    }
  }
}
