import Link from "next/link";
import { directoryHref } from "../../services/directory-filters";
import { SectionPage } from "../../components/section-page";
import { departments, territorialCoverage } from "../../services/round-facts";

export const metadata = { title: "Explorador territorial" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Elige un departamento para consultar sus municipios con convocatorias verificadas.</p>
      <Link href={directoryHref({ query: "", territory: "nacional" }, 1)} className="mt-3 inline-block font-semibold text-[var(--green)] underline underline-offset-4">
        Ver convocatorias de cobertura nacional
      </Link>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {Object.entries(departments).map(([slug, name]) => (
          <li key={slug} className="py-3">
            <Link href={`/municipios?departamento=${slug}`} className="font-semibold text-[var(--green)] underline underline-offset-4">
              Ver municipios de {name}
            </Link>
            <p className="text-base">{Object.values(territorialCoverage).filter((item) => item.department === slug).map((item) => item.name).join(" · ")}</p>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
