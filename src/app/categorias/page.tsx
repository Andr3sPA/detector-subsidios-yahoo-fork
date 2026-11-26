import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Categorías de beneficios" };

export default function Page() {
  return <SectionPage title={metadata.title}><p>Las categorías aparecerán al incorporar programas verificados.</p></SectionPage>;
}
