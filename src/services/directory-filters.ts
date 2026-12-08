import { z } from "zod";
import { territoryLabels, topicLabels } from "./round-facts";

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

const directoryStatusFilter = z.enum([...directoryStatus.options, "accepting", "recently_closed"]);
export const directoryStatusFilterLabels = {
  accepting: "Abiertas o con cierre hoy",
  recently_closed: "Cerradas en los últimos 30 días",
  ...directoryStatusLabels,
};

const benefitType = z.enum(["forgivable_credit", "financing", "free_training", "subsidy"]);
type BenefitType = z.infer<typeof benefitType>;

const directorySort = z.enum(["deadline_asc", "deadline_desc", "name"]);
type DirectorySort = z.infer<typeof directorySort>;

export const directorySortLabels: Record<DirectorySort, string> = {
  deadline_asc: "Cierre más próximo",
  deadline_desc: "Cierre más lejano",
  name: "Nombre A-Z",
};

export const benefitTypeLabels: Record<BenefitType, string> = {
  forgivable_credit: "Crédito condonable",
  financing: "Financiación",
  free_training: "Formación gratuita",
  subsidy: "Subsidio",
};

export type DirectoryFilters = {
  query: string;
  status?: z.infer<typeof directoryStatusFilter>;
  benefitType?: BenefitType;
  sort?: DirectorySort;
  topic?: keyof typeof topicLabels;
  territory?: keyof typeof territoryLabels;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
};

export type RoundScope = Pick<DirectoryFilters, "topic" | "territory">;

function knownKey<T extends string>(value: unknown, labels: Record<T, string>): T | undefined {
  return typeof value === "string" && Object.hasOwn(labels, value) ? value as T : undefined;
}

export function readRoundScope(params: Record<string, string | string[] | undefined>): RoundScope {
  const topic = knownKey(params.tema, topicLabels);
  const territory = knownKey(params.territorio, territoryLabels);
  return { ...(topic ? { topic } : {}), ...(territory ? { territory } : {}) };
}

export function directoryHref(filters: DirectoryFilters, page: number) {
  const query = new URLSearchParams();
  if (filters.query) query.set("q", filters.query);
  if (filters.status) query.set("estado", filters.status);
  if (filters.benefitType) query.set("tipo", filters.benefitType);
  if (filters.sort) query.set("orden", filters.sort);
  if (filters.topic) query.set("tema", filters.topic);
  if (filters.territory) query.set("territorio", filters.territory);
  if (filters.dateFrom) query.set("fecha_desde", filters.dateFrom);
  if (filters.dateTo) query.set("fecha_hasta", filters.dateTo);
  if (page > 1) query.set("pagina", String(page));
  const search = query.toString();
  return search ? `/beneficios?${search}` : "/beneficios";
}

export function readDirectoryFilters(params: Record<string, string | string[] | undefined>): DirectoryFilters {
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = directoryStatusFilter.safeParse(params.estado);
  const type = benefitType.safeParse(params.tipo);
  const sort = directorySort.safeParse(params.orden);
  const dateFrom = z.iso.date().safeParse(params.fecha_desde);
  const dateTo = z.iso.date().safeParse(params.fecha_hasta);
  const page = typeof params.pagina === "string" && /^[1-9]\d*$/.test(params.pagina)
    ? Number(params.pagina) : 1;
  return {
    query,
    ...(status.success ? { status: status.data } : {}),
    ...(type.success ? { benefitType: type.data } : {}),
    ...(sort.success ? { sort: sort.data } : {}),
    ...readRoundScope(params),
    ...(dateFrom.success ? { dateFrom: dateFrom.data } : {}),
    ...(dateTo.success ? { dateTo: dateTo.data } : {}),
    ...(page > 1 && Number.isSafeInteger(page * directoryPageSize) ? { page } : {}),
  };
}
