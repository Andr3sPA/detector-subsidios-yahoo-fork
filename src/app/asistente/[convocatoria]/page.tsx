import { notFound } from "next/navigation";
import { compatibilityPrograms } from "../../../services/compatibility";
import { AssistantPage } from "../assistant-page";

export const metadata = { title: "Asistente de beneficios" };
export const dynamicParams = false;

export function generateStaticParams() {
  return compatibilityPrograms.map(({ id }) => ({ convocatoria: id }));
}

export default async function Page({ params }: { params: Promise<{ convocatoria: string }> }) {
  const { convocatoria } = await params;
  const initialSelection = compatibilityPrograms.findIndex(({ id }) => id === convocatoria);
  if (initialSelection === -1) notFound();

  return <AssistantPage initialSelection={initialSelection} />;
}
