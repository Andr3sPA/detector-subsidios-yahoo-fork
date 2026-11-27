import { z } from "zod";

export const directoryStatus = z.enum(["scheduled", "opening_day", "open", "closing_day", "closed"]);
export type DirectoryStatus = z.infer<typeof directoryStatus>;

export const directoryStatusLabels: Record<DirectoryStatus, string> = {
  scheduled: "Próxima apertura",
  opening_day: "Apertura hoy · horario por confirmar",
  open: "Inscripciones abiertas",
  closing_day: "Cierre hoy · horario por confirmar",
  closed: "Cerrada",
};

export type DirectoryFilters = { query: string; status?: DirectoryStatus };

export function readDirectoryFilters(params: Record<string, string | string[] | undefined>): DirectoryFilters {
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = directoryStatus.safeParse(params.estado);
  return { query, ...(status.success ? { status: status.data } : {}) };
}
