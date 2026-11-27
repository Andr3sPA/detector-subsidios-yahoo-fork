import { z } from "zod";

const interval = z.object({
  kind: z.enum(["payment", "registration"]),
  programId: z.string().min(1),
  sourceUrl: z.url({ protocol: /^https$/ }),
  publishedOn: z.iso.date(),
  startsOn: z.iso.date(),
  endsOn: z.iso.date(),
}).refine((item) => item.startsOn <= item.endsOn, {
  message: "La fecha final debe ser igual o posterior a la inicial.",
});

export const programEvidenceSchema = interval;
type ProgramEvidence = z.infer<typeof programEvidenceSchema>;

export function hasConfirmedRegistration(
  evidence: readonly ProgramEvidence[],
  programId: string,
  asOf: string,
): boolean {
  const date = z.iso.date().parse(asOf);
  return evidence.some((item) =>
    item.kind === "registration" &&
    item.programId === programId &&
    item.publishedOn <= date &&
    item.startsOn <= date &&
    date <= item.endsOn,
  );
}
