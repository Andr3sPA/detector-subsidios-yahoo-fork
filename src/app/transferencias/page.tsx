import Link from "next/link";
import { OfficialSourceLink } from "../../components/official-source-link";
import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Transferencias y otros apoyos" };

const programs = [
  {
    name: "Renta Ciudadana",
    audience: "Hogares en pobreza o vulnerabilidad.",
    access: "Consulta las líneas del programa y los criterios de focalización en Prosperidad Social.",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/",
  },
  {
    name: "Renta Joven",
    audience: "Jóvenes que estudian y cumplen los criterios de focalización del programa.",
    access: "Revisa los requisitos de edad, matrícula y focalización en la ficha oficial.",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  },
  {
    name: "Colombia Mayor",
    audience: "Personas mayores sin pensión, en pobreza o vulnerabilidad.",
    access: "Consulta los requisitos y acércate a la alcaldía de tu municipio para solicitar orientación sobre la inscripción.",
    url: "https://prosperidadsocial.gov.co/colombia-mayor/",
  },
  {
    name: "Compensación del IVA",
    audience: "Hogares en pobreza extrema o moderada que cumplen los criterios de focalización.",
    access: "El programa no recibe inscripciones. En la fuente oficial puedes consultar cómo se seleccionan los hogares.",
    url: "https://prosperidadsocial.gov.co/iva/",
  },
  {
    name: "Familias en su Tierra",
    audience: "Hogares víctimas de desplazamiento forzado que han retornado o han sido reubicados en zonas rurales.",
    access: "Consulta los territorios priorizados y las condiciones de acompañamiento para vivienda, autoconsumo y proyectos productivos.",
    url: "https://prosperidadsocial.gov.co/sgpp/inclusion-productiva/familias-en-su-tierra/",
  },
  {
    name: "Red de Seguridad Alimentaria (ReSA)",
    audience: "Hogares en pobreza o vulnerabilidad y comunidades priorizadas por el programa.",
    access: "Consulta los requisitos y la cobertura. El apoyo incluye insumos y asesoría para producir alimentos para el hogar.",
    url: "https://prosperidadsocial.gov.co/sgpp/inclusion-productiva/resa/",
  },
  {
    name: "Cambia Mi Casa",
    entity: "Ministerio de Vivienda, Ciudad y Territorio",
    audience: "Hogares que necesitan mejorar su vivienda urbana o rural y cumplen los requisitos del programa.",
    access: "Pregunta en la alcaldía o a la entidad ejecutora si hay un proyecto activo en tu municipio. Allí se confirman las fechas y el canal de postulación para hogares.",
    url: "https://www.minvivienda.gov.co/viceministerio-de-vivienda/mejoramiento-de-vivienda",
  },
  {
    name: "Subsidio al desempleo (Mecanismo de Protección al Cesante)",
    entity: "Cajas de Compensación Familiar",
    audience: "Personas desempleadas que hicieron aportes a una caja de compensación y cumplen las condiciones del mecanismo.",
    access: "Consulta los requisitos y presenta la solicitud ante la última caja a la que estuviste afiliado. Según el caso, el apoyo puede incluir aportes a salud y pensión.",
    url: "https://www.ssf.gov.co/preguntas-frecuentes-fosfec",
  },
];

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta a quién se dirige cada programa y cómo acceder. La entidad responsable confirma requisitos, cupos y disponibilidad.</p>
      <ul className="my-5 grid gap-4">
        {programs.map(({ name, entity = "Prosperidad Social", audience, access, url }) => (
          <li key={url} className="round-card">
            <h2 className="text-xl font-bold">{name}</h2>
            <p className="round-meta">{entity}</p>
            <p className="mt-2">{audience}</p>
            <p className="my-2">{access}</p>
            <OfficialSourceLink href={url} className="font-semibold text-[var(--green)] underline">Consultar {name}</OfficialSourceLink>
          </li>
        ))}
      </ul>
      <Link href="/beneficios" prefetch={false} className="font-semibold text-[var(--green)] underline">Ver directorio de convocatorias</Link>
    </SectionPage>
  );
}
