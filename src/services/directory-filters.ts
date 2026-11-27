import { z } from "zod";

export const directoryPageSize = 25;

export const directoryStatus = z.enum(["scheduled", "opening_day", "open", "closing_day", "closed"]);
export type DirectoryStatus = z.infer<typeof directoryStatus>;

export const directoryStatusLabels: Record<DirectoryStatus, string> = {
  scheduled: "Próxima apertura",
  opening_day: "Apertura hoy · horario por confirmar",
  open: "Inscripciones abiertas",
  closing_day: "Cierre hoy · horario por confirmar",
  closed: "Cerrada",
};

const benefitType = z.enum(["forgivable_credit", "financing"]);
type BenefitType = z.infer<typeof benefitType>;

export const benefitTypeLabels: Record<BenefitType, string> = {
  forgivable_credit: "Crédito condonable",
  financing: "Financiación",
};

export type DirectoryFilters = { query: string; status?: DirectoryStatus; benefitType?: BenefitType; page?: number };

export function directoryHref(filters: DirectoryFilters, page: number) {
  const query = new URLSearchParams();
  if (filters.query) query.set("q", filters.query);
  if (filters.status) query.set("estado", filters.status);
  if (filters.benefitType) query.set("tipo", filters.benefitType);
  if (page > 1) query.set("pagina", String(page));
  const search = query.toString();
  return search ? `/beneficios?${search}` : "/beneficios";
}

export function readDirectoryFilters(params: Record<string, string | string[] | undefined>): DirectoryFilters {
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = directoryStatus.safeParse(params.estado);
  const type = benefitType.safeParse(params.tipo);
  const page = typeof params.pagina === "string" && /^[1-9]\d*$/.test(params.pagina)
    ? Number(params.pagina) : 1;
  return {
    query,
    ...(status.success ? { status: status.data } : {}),
    ...(type.success ? { benefitType: type.data } : {}),
    ...(page > 1 && Number.isSafeInteger(page * directoryPageSize) ? { page } : {}),
  };
}
