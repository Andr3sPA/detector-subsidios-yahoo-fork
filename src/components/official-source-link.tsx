import type { ReactNode } from "react";
import { officialLink } from "../services/round-display";

export function OfficialSourceLink({ href, children, className }: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const safeHref = officialLink(href);
  if (!safeHref) return null;

  const destination = new URL(safeHref).hostname;
  return (
    <span className="grid gap-1">
      <a href={safeHref} className={className}>{children}</a>
      <span className="text-sm" role="note">
        Destino externo: {destination}. No verificado automáticamente; no confirmamos disponibilidad ni redirecciones. Comprueba el dominio antes de continuar.
      </span>
    </span>
  );
}
