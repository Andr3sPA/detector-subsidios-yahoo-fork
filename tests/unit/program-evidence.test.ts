import { expect, it } from "vitest";
import { hasConfirmedRegistration, programEvidenceSchema } from "../../src/services/sources/program-evidence";
import rentaJoven from "../../src/services/sources/renta-joven-evidence.json";

const evidence = programEvidenceSchema.array().parse(rentaJoven);

it("mantiene un ciclo de pagos fuera de las inscripciones de Renta Joven", () => {
  expect(evidence[0].kind).toBe("payment");
  expect(hasConfirmedRegistration(evidence, "renta-joven", "2026-11-26")).toBe(false);
});

it("exige el programa, la fecha de publicación y el intervalo de inscripción", () => {
  const registration = programEvidenceSchema.parse({
    kind: "registration",
    programId: "programa-de-prueba",
    sourceUrl: "https://example.org/convocatoria",
    publishedOn: "2026-11-25",
    startsOn: "2026-11-26",
    endsOn: "2026-12-01",
  });
  expect(hasConfirmedRegistration([registration], registration.programId, "2026-11-26")).toBe(true);
  expect(hasConfirmedRegistration([registration], registration.programId, "2026-12-01")).toBe(true);
  expect(hasConfirmedRegistration([registration], registration.programId, "2026-12-02")).toBe(false);
  expect(hasConfirmedRegistration([registration], "otro-programa", "2026-11-26")).toBe(false);
  expect(hasConfirmedRegistration(
    [{ ...registration, publishedOn: "2026-11-27" }], registration.programId, "2026-11-26",
  )).toBe(false);
});

it("rechaza fechas inválidas o un intervalo invertido", () => {
  expect(programEvidenceSchema.safeParse({ ...rentaJoven[0], startsOn: "2026-02-30" }).success).toBe(false);
  expect(programEvidenceSchema.safeParse({ ...rentaJoven[0], endsOn: "2026-11-25" }).success).toBe(false);
});
