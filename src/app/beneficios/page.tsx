import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Directorio de beneficios" };

export default function Page() {
  return <SectionPage title={metadata.title}><p>Aún no hay programas verificados. El directorio mostrará oportunidades cuando termine la primera importación de fuentes oficiales.</p></SectionPage>;
}
