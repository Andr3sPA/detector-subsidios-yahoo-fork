import Link from "next/link";
import { SectionPage } from "../../components/section-page";
import { directoryHref } from "../../services/directory-filters";
import { departments, roundFacts, territorialCoverage, topicLabels, type Territory } from "../../services/round-facts";

export const metadata = { title: "Municipios" };

export default async function Page({ searchParams }: {
  searchParams?: Promise<{ departamento?: string | string[] }>;
} = {}) {
  const { departamento } = await searchParams ?? {};
  const department = typeof departamento === "string" && Object.hasOwn(departments, departamento)
    ? departamento as keyof typeof departments : undefined;
  const coverage = (Object.keys(territorialCoverage) as Territory[])
    .filter((slug) => !department || territorialCoverage[slug].department === department);

  return (
    <SectionPage title={department ? `Municipios de ${departments[department]}` : "Municipios con cobertura"}>
      <ul className="divide-y divide-[var(--line)]">
        {coverage.map((slug) => {
          const item = territorialCoverage[slug];
          const topics = new Set(roundFacts.filter((round) => round.territories.includes(slug)).map((round) => topicLabels[round.topic]));
          return (
            <li key={slug} className="py-3">
              <Link href={directoryHref({ query: "", territory: slug }, 1)} className="font-semibold text-[var(--green)] underline underline-offset-4">
                Ver convocatorias de {item.name}
              </Link>
              <p className="text-base">{departments[item.department]} · {Array.from(topics).join(" · ")}</p>
            </li>
          );
        })}
      </ul>
      <Link href="/departamentos" className="mt-4 inline-block text-base underline">Volver a departamentos</Link>
    </SectionPage>
  );
}
