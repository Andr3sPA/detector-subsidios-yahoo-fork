import { SectionPage } from "../../components/section-page";
import { OfficialSourceLink } from "../../components/official-source-link";
import officialProgramLinks from "../../services/sources/official-program-links.json";
import Link from "next/link";

export const metadata = { title: "Fuentes oficiales" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta en la entidad responsable las fechas de inscripción y las condiciones de acceso.</p>
      <section className="mt-5 rounded-xl border border-[var(--line)] bg-white p-4">
        <h2 className="text-xl font-semibold">Cómo se incorpora una oportunidad</h2>
        <p className="mt-2">
          Cada edición debe tener una identidad estable, fuente oficial, fechas y requisitos publicados, y permiso o licencia de reutilización comprobable.
          El estado se calcula desde las fechas y no confirma que el formulario siga funcionando.
        </p>
        <p className="mt-2">
          El flujo de descubrimiento del repositorio consulta metadatos de Datos.gov.co con términos como cofinanciación productiva, incentivos y alivios:
          {" "}<code>npm run sources:discover:opportunities</code>. No lee filas de datasets, no guarda resultados ni agrega convocatorias.
          Los candidatos requieren revisión de la ficha individual, licencia, vigencia y posibles datos personales antes de proponer un cambio.
        </p>
        <p className="mt-2">Los resultados de asignaciones, pagos, beneficiarios, trámites o procesos de contratación no se presentan como convocatorias abiertas.</p>
      </section>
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
