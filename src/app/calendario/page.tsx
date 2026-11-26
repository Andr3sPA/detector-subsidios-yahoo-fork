import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Calendario de oportunidades" };

export default function Page() {
  return <SectionPage title={metadata.title}><p>Aún no hay fechas verificadas para mostrar.</p></SectionPage>;
}
