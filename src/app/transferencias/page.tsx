import Link from "next/link";
import { OfficialSourceLink } from "../../components/official-source-link";
import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Transferencias y otros apoyos" };

const topics = {
  hogar: "Ingresos del hogar",
  educacion: "Educación",
  alimentacion: "Alimentación y apoyo rural",
  vivienda: "Vivienda",
  transporte: "Transporte",
  empleo: "Empleo",
  emprendimiento: "Emprendimiento",
};

const programs = [
  {
    name: "Renta Ciudadana",
    topic: "hogar",
    audience: "Hogares en pobreza o vulnerabilidad.",
    access: "Consulta las líneas del programa y los criterios de focalización en Prosperidad Social.",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-ciudadana/",
  },
  {
    name: "Cuota monetaria del subsidio familiar",
    topic: "hogar",
    entity: "Cajas de Compensación Familiar",
    audience: "Trabajadores dependientes afiliados a una caja de compensación que cumplen los requisitos de ingresos y tienen personas a cargo que reúnen las condiciones.",
    access: "Consulta en tu caja qué documentos debes presentar para acreditar a las personas a tu cargo y solicitar la cuota.",
    url: "https://www.ssf.gov.co/preguntas-frecuentes-subsidio",
  },
  {
    name: "Renta Joven",
    topic: "educacion",
    audience: "Jóvenes que estudian y cumplen los criterios de focalización del programa.",
    access: "Revisa los requisitos de edad, matrícula y focalización en la ficha oficial.",
    url: "https://prosperidadsocial.gov.co/sgpp/transferencias/renta-joven/",
  },
  {
    name: "Puedo Estudiar (gratuidad en la matrícula)",
    topic: "educacion",
    entity: "Ministerio de Educación Nacional",
    audience: "Estudiantes de pregrado en instituciones públicas de educación superior que participan en la política y que cumplen sus requisitos.",
    access: "Consulta el reglamento vigente y pregunta en tu institución cómo verificar si puedes acceder a la cobertura de la matrícula ordinaria neta.",
    url: "https://www.mineducacion.gov.co/portal/Educacion-Superior/Politica-de-Gratuidad-Puedo-Estudiar/",
  },
  {
    name: "Colombia Mayor",
    topic: "hogar",
    audience: "Personas mayores sin pensión, en pobreza o vulnerabilidad.",
    access: "Consulta los requisitos y acércate a la alcaldía de tu municipio para solicitar orientación sobre la inscripción.",
    url: "https://prosperidadsocial.gov.co/colombia-mayor/",
  },
  {
    name: "Compensación del IVA",
    topic: "hogar",
    audience: "Hogares en pobreza extrema o moderada que cumplen los criterios de focalización.",
    access: "El programa no recibe inscripciones. En la fuente oficial puedes consultar cómo se seleccionan los hogares.",
    url: "https://prosperidadsocial.gov.co/iva/",
  },
  {
    name: "Familias en su Tierra",
    topic: "alimentacion",
    audience: "Hogares víctimas de desplazamiento forzado que han retornado o han sido reubicados en zonas rurales.",
    access: "Consulta los territorios priorizados y las condiciones de acompañamiento para vivienda, autoconsumo y proyectos productivos.",
    url: "https://prosperidadsocial.gov.co/sgpp/inclusion-productiva/familias-en-su-tierra/",
  },
  {
    name: "Red de Seguridad Alimentaria (ReSA)",
    topic: "alimentacion",
    audience: "Hogares en pobreza o vulnerabilidad y comunidades priorizadas por el programa.",
    access: "Consulta los requisitos y la cobertura. El apoyo incluye insumos y asesoría para producir alimentos para el hogar.",
    url: "https://prosperidadsocial.gov.co/sgpp/inclusion-productiva/resa/",
  },
  {
    name: "Cambia Mi Casa",
    topic: "vivienda",
    entity: "Ministerio de Vivienda, Ciudad y Territorio",
    audience: "Hogares que necesitan mejorar su vivienda urbana o rural y cumplen los requisitos del programa.",
    access: "Pregunta en la alcaldía o a la entidad ejecutora si hay un proyecto activo en tu municipio. Allí se confirman las fechas y el canal de postulación para hogares.",
    url: "https://www.minvivienda.gov.co/viceministerio-de-vivienda/mejoramiento-de-vivienda",
  },
  {
    name: "Subsidio de vivienda de las cajas de compensación",
    topic: "vivienda",
    entity: "Cajas de Compensación Familiar",
    audience: "Hogares afiliados a una caja de compensación que cumplen los requisitos de la modalidad de vivienda.",
    access: "Pregunta en tu caja por las modalidades disponibles para compra de vivienda nueva, construcción en sitio propio o mejoramiento. Allí puedes consultar las fechas, el formulario y los documentos para postularte.",
    url: "https://www.ssf.gov.co/preguntas-frecuentes-vivienda/",
  },
  {
    name: "Ahorro para mi Casa (Bogotá)",
    topic: "vivienda",
    entity: "Secretaría Distrital del Hábitat de Bogotá",
    audience: "Hogares de Bogotá que cumplen los requisitos del subsidio de arrendamiento y pueden realizar el ahorro exigido.",
    access: "Consulta en la ficha distrital las condiciones de ahorro y cómo postularte cuando haya una convocatoria.",
    url: "https://habitatbogota.gov.co/transparencia/tramites-servicios/acceso-vivienda/ahorro-para-mi-casa",
  },
  {
    name: "Oferta Preferente (Bogotá)",
    topic: "vivienda",
    entity: "Secretaría Distrital del Hábitat de Bogotá",
    audience: "Hogares de menores ingresos que buscan comprar vivienda nueva VIS o VIP en un proyecto con unidades reservadas por el Distrito.",
    access: "Consulta los proyectos disponibles y los requisitos vigentes. Pregunta en la sala de ventas del proyecto si puedes iniciar allí la inscripción.",
    url: "https://habitatbogota.gov.co/transparencia/tramites-servicios/acceso-vivienda/oferta-preferente",
  },
  {
    name: "Reactiva tu Compra (Bogotá)",
    topic: "vivienda",
    entity: "Secretaría Distrital del Hábitat de Bogotá",
    audience: "Hogares con dificultades para completar el pago inicial o la financiación de una vivienda VIS o VIP próxima a escriturarse en Bogotá.",
    access: "El Distrito publicó un aporte de 10 salarios mínimos mensuales para 2026. Consulta en la sala de ventas si tu proyecto está inscrito y si hay recursos para tramitar la solicitud.",
    url: "https://habitatbogota.gov.co/transparencia/tramites-servicios/acceso-vivienda/reactiva-tu-hogar",
  },
  {
    name: "Reduce tu Cuota (Bogotá)",
    topic: "vivienda",
    entity: "Secretaría Distrital del Hábitat de Bogotá",
    audience: "Hogares con crédito hipotecario o leasing habitacional aprobado para vivienda nueva VIS o VIP en Bogotá.",
    access: "El subsidio de 2026 se aplica en 48 cuotas mensuales. Pide el formulario a la entidad financiera antes del desembolso del crédito o de firmar el leasing y confirma los requisitos vigentes.",
    url: "https://habitatbogota.gov.co/transparencia/tramites-servicios/acceso-vivienda/reduce-tu-cuota",
  },
  {
    name: "Subsidio Distrital de Vivienda Nueva (Medellín)",
    topic: "vivienda",
    entity: "Isvimed",
    audience: "Hogares residentes en Medellín que buscan comprar vivienda nueva VIS o VIP y cumplen los requisitos del subsidio distrital.",
    access: "Consulta con Isvimed los requisitos de residencia e ingresos, los documentos y el canal oficial de inscripción.",
    url: "https://isvimed.gov.co/Paginas/Vivienda-Nueva.aspx",
  },
  {
    name: "Subsidio Distrital de Vivienda Nueva (Cali)",
    topic: "vivienda",
    entity: "Secretaría de Vivienda Social y Hábitat de Cali",
    audience: "Hogares que buscan adquirir vivienda nueva de interés social o prioritario en Cali y cumplen las condiciones de la convocatoria distrital.",
    access: "Consulta el listado oficial de convocatorias para confirmar si hay una edición abierta y revisar sus requisitos, fechas y canal de postulación.",
    url: "https://www.cali.gov.co/vivienda/publicaciones/150846/convocatorias-de-la-secretaria-de-vivienda-social-y-habitat/",
  },
  {
    name: "Mi Techo Propio (Barranquilla)",
    topic: "vivienda",
    entity: "Secretaría Distrital de Planeación de Barranquilla",
    audience: "Hogares residentes en Barranquilla con ingresos de hasta cuatro salarios mínimos mensuales que buscan comprar vivienda nueva VIS o VIP en un proyecto registrado.",
    access: "Revisa los proyectos y requisitos en la guía distrital. Consulta disponibilidad con la constructora registrada, que tramita la postulación ante el Distrito.",
    url: "https://barranquilla.gov.co/planeacion/subsidios-de-vivienda",
  },
  {
    name: "Alivio a la Cuota de Mi Techo Propio (Barranquilla)",
    topic: "vivienda",
    entity: "Secretaría Distrital de Planeación de Barranquilla",
    audience: "Hogares que compraron vivienda VIS o VIP con Mi Techo Propio en la modalidad no concurrente y tienen crédito hipotecario o leasing habitacional con una entidad registrada.",
    access: "El apoyo reduce la cuota mensual. Revisa la guía distrital y consulta con tu entidad financiera si puedes solicitarlo y qué condiciones aplican.",
    url: "https://barranquilla.gov.co/alivio-a-la-cuota-de-mi-techo-propio-que-es-y-como-funciona",
  },
  {
    name: "Pasajes Gratis de TransMilenio (Bogotá)",
    topic: "transporte",
    entity: "Secretaría Distrital de Integración Social de Bogotá",
    audience: "Personas mayores, personas con discapacidad y personas en situación de pobreza que el Distrito prioriza a través de Ingreso Mínimo Garantizado.",
    access: "Consulta si tienes pasajes asignados en el portal oficial. Si tienes una recarga, puedes activarla en taquillas de TransMilenio o puntos de carga automáticos con pantalla usando tu tarjeta TuLlave personalizada.",
    url: "https://www.integracionsocial.gov.co/SitePages/Qu%C3%A9-es-la-estrategia-Ingreso-M%C3%ADnimo-Garantizado-%28IMG%29.aspx",
  },
  {
    name: "Perfil Estudiante Municipio para el Metro (Medellín)",
    topic: "transporte",
    entity: "Secretaría de Educación de Medellín",
    audience: "Estudiantes de instituciones oficiales de Medellín que viven en estratos 1 a 3. La guía indica el rango general de 10 a 28 años y detalla las excepciones.",
    access: "Consulta los requisitos de la tarifa preferencial del Sistema Metro y pregunta en tu institución educativa por el trámite y las fechas de postulación.",
    url: "https://www.medellin.gov.co/es/secretaria-de-educacion/estudiantes/transporte-escolar/",
  },
  {
    name: "Tiquete Estudiantil para buses (Medellín)",
    topic: "transporte",
    entity: "Secretaría de Educación de Medellín",
    audience: "Estudiantes de instituciones oficiales que viven en Medellín y necesitan transporte público para ir a estudiar. La guía detalla los requisitos de edad, distancia y focalización.",
    access: "El tiquete cubre el 50 % de la tarifa en rutas de transporte colectivo de empresas participantes. Pregunta en tu institución por la solicitud, los cupos y las rutas disponibles.",
    url: "https://www.medellin.gov.co/es/secretaria-de-educacion/estudiantes/transporte-escolar/",
  },
  {
    name: "Subsidio de Transporte Escolar con tarjeta MIO (Cali)",
    topic: "transporte",
    entity: "Secretaría de Educación de Cali",
    audience: "Estudiantes de instituciones educativas oficiales de Cali que cumplen los criterios de la estrategia distrital de transporte escolar.",
    access: "Pregunta en tu colegio cómo se solicita el apoyo para los viajes en el MIO. En la página de Transporte Escolar de la Alcaldía puedes consultar el manual operativo del año lectivo.",
    url: "https://www.cali.gov.co/educacion/publicaciones/166488/transporte-escolar/",
  },
  {
    name: "Capital semilla de Fondo Emprender (SENA)",
    topic: "emprendimiento",
    entity: "Servicio Nacional de Aprendizaje (SENA)",
    audience: "Personas y equipos con una iniciativa o negocio que cumplan el perfil y la cobertura de una convocatoria del Fondo Emprender.",
    access: "Consulta las convocatorias y pide orientación en un Centro de Desarrollo Empresarial del SENA. El capital asignado puede condonarse si cumples las metas y obligaciones del plan aprobado.",
    url: "https://www.sena.edu.co/empleabilidad/fondo-emprender",
  },
  {
    name: "Subsidio al desempleo (Mecanismo de Protección al Cesante)",
    topic: "empleo",
    entity: "Cajas de Compensación Familiar",
    audience: "Personas desempleadas que hicieron aportes a una caja de compensación y cumplen las condiciones del mecanismo.",
    access: "Consulta los requisitos y presenta la solicitud ante la última caja a la que estuviste afiliado. Según el caso, el apoyo puede incluir aportes a salud y pensión.",
    url: "https://www.ssf.gov.co/preguntas-frecuentes-fosfec",
  },
  {
    name: "Incentivo a la Capitalización Rural (ICR)",
    topic: "alimentacion",
    entity: "FINAGRO",
    audience: "Productores agropecuarios que financian una inversión elegible con un crédito registrado por su intermediario financiero.",
    access: "Pregunta en tu entidad financiera si tu inversión y tu crédito pueden acceder al ICR y si hay recursos disponibles. Si FINAGRO otorga el incentivo, se abona al saldo del crédito. La disponibilidad de la bolsa nacional está por confirmar.",
    url: "https://www.finagro.com.co/atencion-servicios-ciudadania/tramites-opa-consulta-informacion/incentivos/incentivo-capitalizacion-rural",
    availabilityUrl: "https://www.finagro.com.co/estadisticas/ejecucion-icr",
  },
] as const;

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Consulta a quién se dirige cada programa y cómo acceder. La entidad responsable confirma requisitos, cupos y disponibilidad.</p>
      <nav aria-label="Temas de apoyo" className="my-4">
        <ul className="flex flex-wrap gap-x-5">
          {Object.entries(topics).map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--green)] underline">{label}</a></li>
          ))}
        </ul>
      </nav>
      {Object.entries(topics).map(([id, label]) => (
        <section key={id} className="my-6" aria-labelledby={id}>
          <h2 id={id} tabIndex={-1} className="scroll-mt-4 text-xl font-bold">{label}</h2>
          <ul className="mt-2 grid gap-4">
            {programs.filter(({ topic }) => topic === id).map((program) => (
              <li key={program.url} className="round-card">
                <h3 className="text-lg font-bold">{program.name}</h3>
                <p className="round-meta">{"entity" in program ? program.entity : "Prosperidad Social"}</p>
                <p className="mt-2">{program.audience}</p>
                <p className="my-2">{program.access}</p>
                <OfficialSourceLink href={program.url} className="font-semibold text-[var(--green)] underline">Consultar {program.name}</OfficialSourceLink>
                {"availabilityUrl" in program && (
                  <OfficialSourceLink href={program.availabilityUrl} className="mt-2 font-semibold text-[var(--green)] underline">
                    Consultar disponibilidad de recursos del ICR
                  </OfficialSourceLink>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Link href="/beneficios" prefetch={false} className="font-semibold text-[var(--green)] underline">Ver directorio de convocatorias</Link>
    </SectionPage>
  );
}
