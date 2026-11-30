import { SectionPage } from "../../components/section-page";
import { compatibilityPrograms } from "../../services/compatibility";
import { roundHref } from "../../services/round-facts";
import { CompatibilityForm } from "./compatibility-form";

const programs = compatibilityPrograms.map(({ title, programSlug, edition, requirements }) => ({
  title, requirements, href: roundHref(programSlug, edition),
}));

export function AssistantPage({ initialSelection = 0 }: { initialSelection?: number }) {
  return (
    <SectionPage title="Asistente de beneficios">
      <p>Elige una convocatoria y revisa sus requisitos básicos. Puedes saltarte preguntas. Tus respuestas se quedan en esta página.</p>
      <CompatibilityForm key={initialSelection} programs={programs} initialSelection={initialSelection} />
    </SectionPage>
  );
}
