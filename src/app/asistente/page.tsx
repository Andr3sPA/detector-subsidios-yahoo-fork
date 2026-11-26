import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Asistente de beneficios" };

export default function Page() {
  return <SectionPage title={metadata.title}><p>El asistente estará disponible cuando se incorporen requisitos oficiales que se puedan evaluar.</p></SectionPage>;
}
