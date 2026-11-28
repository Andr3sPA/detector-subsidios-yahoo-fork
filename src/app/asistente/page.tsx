import { SectionPage } from "../../components/section-page";
import { compatibilityPrograms } from "../../services/compatibility";
import { roundHref } from "../../services/round-facts";
import { CompatibilityForm } from "./compatibility-form";

export const metadata = { title: "Asistente de beneficios" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <p>Elige una convocatoria y revisa sus requisitos básicos. Puedes saltarte preguntas. Tus respuestas se quedan en esta página.</p>
      <CompatibilityForm programs={compatibilityPrograms.map(({ title, programSlug, edition, questions }) => ({
        title, questions, href: roundHref(programSlug, edition),
      }))} />
    </SectionPage>
  );
}
