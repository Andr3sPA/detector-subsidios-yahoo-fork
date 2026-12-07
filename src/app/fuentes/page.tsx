import { SectionPage } from "../../components/section-page";
import { OfficialSourceLink } from "../../components/official-source-link";
import officialProgramLinks from "../../services/sources/official-program-links.json";
import Link from "next/link";

export const metadata = { title: "Fuentes oficiales" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta en la entidad responsable las fechas de inscripción y las condiciones de acceso.</p>
      <p className="mt-4">
        <Link href="/fuentes/revision" className="font-semibold text-[var(--green)] underline underline-offset-4">
          Revisar señales técnicas de fuentes
        </Link>
      </p>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {officialProgramLinks.map(({ name, entity, url }) => (
          <li key={url} className="grid gap-1 py-3">
            <OfficialSourceLink href={url} className="font-semibold text-[var(--green)] underline underline-offset-4">{name}</OfficialSourceLink>
            <span className="block text-base">{entity}</span>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
