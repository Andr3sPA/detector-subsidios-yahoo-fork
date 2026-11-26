import { SectionPage } from "../../components/section-page";

export const metadata = { title: "Metodología" };

export default function Page() {
  return <SectionPage title={metadata.title}><p>Las coincidencias se basarán en requisitos publicados por las entidades responsables. Cada entidad decide la asignación del beneficio.</p></SectionPage>;
}
