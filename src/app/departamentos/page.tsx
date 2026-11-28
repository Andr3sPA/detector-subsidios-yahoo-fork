import Link from "next/link";
import { directoryHref } from "../../services/directory-filters";
import { SectionPage } from "../../components/section-page";
import { departments, territorialCoverage } from "../../services/round-facts";

export const metadata = { title: "Explorador territorial" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta convocatorias verificadas por departamento o municipio.</p>
      <Link href={directoryHref({ query: "", territory: "nacional" }, 1)} className="mt-3 inline-block font-semibold text-[var(--green)] underline underline-offset-4">
        Ver convocatorias de cobertura nacional
      </Link>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {(Object.keys(departments) as (keyof typeof departments)[]).map((slug) => {
          const name = departments[slug];
          const municipalities = Object.values(territorialCoverage).filter((item) => item.department === slug);
          return (
            <li key={slug} className="py-3">
              <Link href={directoryHref({ query: "", territory: slug }, 1)} className="font-semibold text-[var(--green)] underline underline-offset-4">
                Ver convocatorias de {name}
              </Link>
              {municipalities.length > 0 && (
                <p className="text-base">
                  <Link href={`/municipios?departamento=${slug}`} className="underline underline-offset-4">Ver municipios de {name}</Link>
                  {` · ${municipalities.map((item) => item.name).join(" · ")}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </SectionPage>
  );
}
