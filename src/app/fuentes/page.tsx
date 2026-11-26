import { SectionPage } from "../../components/section-page";
import officialProgramLinks from "../../services/sources/official-program-links.json";

export const metadata = { title: "Fuentes oficiales" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta en la entidad responsable las fechas de inscripción y las condiciones de acceso.</p>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {officialProgramLinks.map(({ name, entity, url }) => (
          <li key={url} className="py-3">
            <a href={url} className="font-semibold text-[var(--green)] underline underline-offset-4">{name}</a>
            <span className="block text-base">{entity}</span>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
