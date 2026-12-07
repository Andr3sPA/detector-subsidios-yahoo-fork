import { expect, it } from "vitest";
import { getRoundStatus } from "../../src/repositories/program-rounds";
import { icetexUndergrad2027Rounds } from "../../src/repositories/icetex-pilot";
import { readDirectoryFilters } from "../../src/services/directory-filters";
import { findRoundFacts, findRoundsByAudience, matchesCoverage, roundHref } from "../../src/services/round-facts";
import { senaVolverACrecerSnapshot } from "../../src/repositories/sena-pilot";
import { prosperidadTelasSnapshot } from "../../src/services/sources/prosperidad-telas";

const round = { opensOn: "2026-10-29", closesAt: new Date("2026-11-19T17:00:00Z") };

it("abre en el instante publicado cuando la entidad confirma la hora", () => {
  const exact = { ...round, opensAt: new Date("2026-10-29T20:00:00Z") };
  expect(getRoundStatus(exact, new Date("2026-10-29T19:59:59Z"))).toBe("scheduled");
  expect(getRoundStatus(exact, new Date("2026-10-29T20:00:00Z"))).toBe("open");
  const sameDay = { ...exact, closesAt: null, closesOn: exact.opensOn };
  expect(getRoundStatus(sameDay, new Date("2026-10-29T19:59:59Z"))).toBe("scheduled");
  expect(getRoundStatus(sameDay, new Date("2026-10-29T20:00:00Z"))).toBe("closing_day");
});

it("encuentra una edición en cada departamento cubierto y conserva la cobertura municipal y nacional", () => {
  const regional = findRoundFacts("fondo-emprender-sena", "168 · Volver a Crecer");
  if (!regional) throw new Error("Falta la ficha de Volver a Crecer");
  for (const slug of ["caldas", "choco", "quindio", "risaralda", "tolima", "valle-del-cauca"]) {
    const filter = readDirectoryFilters({ territorio: slug }).territory;
    expect(filter).toBe(slug);
    if (!filter) throw new Error(`Falta el filtro ${slug}`);
    expect(matchesCoverage(regional.territories, filter)).toBe(true);
  }
  expect(matchesCoverage(regional.territories, "nacional")).toBe(false);
  expect(matchesCoverage(regional.territories, "huila")).toBe(false);
  expect(matchesCoverage(["san-agustin"], "huila")).toBe(true);
  expect(matchesCoverage(["san-agustin"], "san-agustin")).toBe(true);
  expect(matchesCoverage(["nacional"], "huila")).toBe(false);
});

it("registra Volver a Crecer con ID estable y deriva su apertura solo del plazo publicado", () => {
  const { stableId, edition, evidence, closesAt } = senaVolverACrecerSnapshot;
  const facts = findRoundFacts("fondo-emprender-sena", edition);
  if (!facts) throw new Error("Falta la ficha de Volver a Crecer");

  expect(stableId).toBe("168-2026");
  expect(facts.routeKey).toBe(stableId);
  expect(facts.routeAliases).toContain("168-volver-a-crecer");
  expect(roundHref("fondo-emprender-sena", edition)).toBe("/beneficios/fondo-emprender-sena/168-2026");
  expect(evidence).toMatchObject({
    sourceUrl: "https://www.fondoemprender.com/SitePages/FondoEmprenderConv1682026.aspx",
    publishedOn: "2026-10-27",
    startsOn: "2026-10-27",
    endsOn: "2026-12-30",
  });
  expect(new Date(closesAt).toISOString()).toBe("2026-12-30T23:00:00.000Z");
  expect(facts.financing).toContain("$34.140.799.482 COP");
  expect(facts.audience).toContain("formalmente constituidos");
  expect(facts.audience).toContain("afectación acreditada");
  expect(facts.statusLabel).toBe("Abierta según fechas publicadas; verificar fuente");
  expect(facts.statusDisclaimer).toContain("no confirma que el formulario siga operando");

  const round = { opensOn: evidence.startsOn, closesAt: new Date(closesAt), closesOn: null };
  expect(getRoundStatus(round, new Date("2026-12-07T12:00:00-05:00"))).toBe("open");
  expect(getRoundStatus(round, new Date(closesAt))).toBe("closed");
});

it("registra la convocatoria histórica de telas con ID CMS, requisitos y cierre confirmado", () => {
  const { stableId, programSlug, edition, evidence } = prosperidadTelasSnapshot;
  const facts = findRoundFacts(programSlug, edition);
  if (!facts) throw new Error("Falta la ficha de entrega de telas");

  expect(stableId).toBe("wp-page-38990");
  expect(facts.routeKey).toBe(stableId);
  expect(roundHref(programSlug, edition)).toBe(`/beneficios/${programSlug}/${stableId}`);
  expect(evidence).toMatchObject({
    sourceUrl: "https://prosperidadsocial.gov.co/Noticias/prosperidad-social-abre-convocatoria-para-que-organizaciones-de-la-economia-popular-reciban-telas-como-insumos-productivos/",
    publishedOn: "2025-06-07",
    startsOn: "2025-06-06",
    endsOn: "2025-06-20",
  });
  expect(facts.territories).toEqual(["nacional"]);
  expect(facts.audience).toContain("tres meses de funcionamiento");
  expect(facts.requirements?.map(({ id }) => id)).toEqual([
    "poblacion-vulnerable",
    "funcionamiento",
    "constitucion-legal",
    "actividad-textil",
    "territorio-nacional",
    "formulario-soportes",
  ]);
  expect(facts.financing).toContain("sin monto asignado por organización");
  expect(facts.officialStatusObservations?.[0]).toMatchObject({
    status: "closed",
    observedOn: "2025-07-04",
    sourceUrl: "https://prosperidadsocial.gov.co/postulaciones-a-la-convocatoria-de-entrega-de-telas/",
  });
  expect(facts.officialStatusObservations?.[0].note).toContain("la evaluación de solicitudes continuaba");
  expect(getRoundStatus(
    { opensOn: evidence.startsOn, closesOn: evidence.endsOn, closesAt: null },
    new Date("2026-12-07T12:00:00-05:00"),
  )).toBe("closed");
});

it("respeta el cambio de día en Bogotá y mantiene la hora de apertura sin confirmar", () => {
  expect(getRoundStatus(round, new Date("2026-10-29T04:59:59Z"))).toBe("scheduled");
  expect(getRoundStatus(round, new Date("2026-10-29T05:00:00Z"))).toBe("opening_day");
  expect(getRoundStatus(round, new Date("2026-10-30T05:00:00Z"))).toBe("open");
});

it("marca la convocatoria como cerrada desde el instante oficial de cierre", () => {
  expect(getRoundStatus(round, new Date("2026-11-19T16:59:59Z"))).toBe("open");
  expect(getRoundStatus(round, new Date("2026-11-19T17:00:00Z"))).toBe("closed");
});

it("valida y conserva fechas del filtro del directorio", () => {
  const filters = readDirectoryFilters({
    fecha_desde: "2026-11-01",
    fecha_hasta: "2026-12-31",
  });
  expect(filters).toMatchObject({ dateFrom: "2026-11-01", dateTo: "2026-12-31" });
  expect(readDirectoryFilters({ fecha_desde: "2026-02-30", fecha_hasta: "no-es-fecha" }))
    .not.toHaveProperty("dateFrom");
  expect(readDirectoryFilters({ fecha_desde: "2026-02-30", fecha_hasta: "no-es-fecha" }))
    .not.toHaveProperty("dateTo");
});

it("acepta solo los órdenes admitidos por el directorio", () => {
  expect(readDirectoryFilters({ orden: "deadline_asc" }).sort).toBe("deadline_asc");
  expect(readDirectoryFilters({ orden: "name" }).sort).toBe("name");
  expect(readDirectoryFilters({ orden: "arbitrary-sql" })).not.toHaveProperty("sort");
});

it("busca por población sin distinguir tildes ni el orden de las palabras", () => {
  expect(findRoundsByAudience("poblacion indigena").map(({ edition }) => edition))
    .toEqual(["162 · Indígenas"]);
  expect(findRoundsByAudience("BOGOTA bachiller").map(({ edition }) => edition))
    .toEqual(["10.1"]);
  expect(findRoundsByAudience("poblacion bogota")).toEqual([]);
});

it("no inventa una hora para cierres publicados solo con fecha", () => {
  const daily = { opensOn: "2026-05-14", closesOn: "2026-06-11", closesAt: null };
  expect(getRoundStatus(daily, new Date("2026-06-11T04:59:59Z"))).toBe("open");
  expect(getRoundStatus(daily, new Date("2026-06-11T05:00:00Z"))).toBe("closing_day");
  expect(getRoundStatus(daily, new Date("2026-06-12T05:00:00Z"))).toBe("closed");
});

it("registra separadamente las seis líneas ICETEX con fechas publicadas de la edición 2027-1", () => {
  expect(icetexUndergrad2027Rounds).toHaveLength(6);
  expect(new Set(icetexUndergrad2027Rounds.map(({ programId }) => programId)).size).toBe(6);
  expect(icetexUndergrad2027Rounds.every(({ edition }) => edition === "2027-1")).toBe(true);

  const flexibleLines = icetexUndergrad2027Rounds.filter(({ endsOn }) => endsOn === "2027-02-19");
  expect(flexibleLines).toHaveLength(5);
  expect(flexibleLines.every(({ startsOn, publishedOn }) =>
    startsOn === "2026-11-03" && publishedOn === "2026-12-04")).toBe(true);

  const medicine = icetexUndergrad2027Rounds.find(({ line }) => line === "Plan Formación en Medicina");
  if (!medicine) throw new Error("Falta la edición de Formación en Medicina.");
  expect(medicine).toMatchObject({ startsOn: "2026-11-03", endsOn: "2026-11-20" });
  expect(findRoundFacts("icetex-pregrado-talento-stem", "2027-1")?.officialStatusObservations?.at(-1))
    .toMatchObject({ status: "open", observedOn: "2026-12-07" });
  expect(findRoundFacts("icetex-pregrado-talento-stem", "2027-1")?.officialStatusObservations?.at(-1)?.note)
    .toContain("pueden cerrar antes");
  expect(findRoundFacts("icetex-pregrado-formacion-medicina", "2027-1")?.officialStatusObservations?.at(-1))
    .toMatchObject({ status: "unavailable", observedOn: "2026-12-07" });
  expect(findRoundFacts("icetex-pregrado-formacion-medicina", "2027-1")?.officialStatusObservations)
    .toMatchObject([
      { status: "unavailable", observedOn: "2026-12-06" },
      { status: "unavailable", observedOn: "2026-12-07" },
    ]);
  expect(getRoundStatus(
    { opensOn: flexibleLines[0].startsOn, closesOn: flexibleLines[0].endsOn, closesAt: null },
    new Date("2026-12-06T17:00:00Z"),
  )).toBe("open");
  expect(getRoundStatus(
    { opensOn: medicine.startsOn, closesOn: medicine.endsOn, closesAt: null },
    new Date("2026-12-06T17:00:00Z"),
  )).toBe("closed");
});

it("mantiene cada observación oficial asociada a una edición, fecha ISO y fuente específica", () => {
  const textileObservation = findRoundFacts(
    "prosperidad-social-entrega-telas",
    "2025 · Entrega de telas",
  )?.officialStatusObservations?.[0];
  expect(textileObservation).toMatchObject({
    status: "closed",
    observedOn: "2025-07-04",
    sourceUrl: "https://prosperidadsocial.gov.co/postulaciones-a-la-convocatoria-de-entrega-de-telas/",
  });

  const histories = icetexUndergrad2027Rounds.map(({ programId, edition, line }) => {
    const history = findRoundFacts(programId, edition)?.officialStatusObservations;
    const observation = history?.at(-1);
    const expectedStatus = line === "Plan Formación en Medicina" ? "unavailable" : "open";
    const expectedUrl = line === "Plan Formación en Medicina"
      ? "https://web.icetex.gov.co/es/-/plan-progresivo-mediano-plazo-linea-tu-eliges-el-40"
      : "https://web.icetex.gov.co/es/-/tu-pagas-el-30";
    expect(observation, `Falta observación para ${line}`).toBeDefined();
    expect(observation).toMatchObject({
      observedOn: "2026-12-07",
      sourceUrl: expectedUrl,
      status: expectedStatus,
    });
    expect(history?.map(({ observedOn }) => observedOn)).toEqual(["2026-12-06", "2026-12-07"]);
    expect(history?.every(({ status, sourceUrl }) =>
      status === expectedStatus && sourceUrl === expectedUrl)).toBe(true);
    return history ?? [];
  });

  expect(histories).toHaveLength(6);
  expect(histories.flat()).toHaveLength(12);
  for (const observation of [...histories.flat(), textileObservation]) {
    if (!observation) throw new Error("Falta una observación oficial");
    expect(observation.observedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(`${observation.observedOn}T00:00:00Z`).toISOString().slice(0, 10))
      .toBe(observation.observedOn);
    expect(observation.sourceUrl).toMatch(/^https:\/\/(prosperidadsocial\.gov\.co|web\.icetex\.gov\.co)\//);
  }
});
