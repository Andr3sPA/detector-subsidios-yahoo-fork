import Link from "next/link";
import { SectionPage } from "../../components/section-page";
import { topicLabels } from "../../services/round-facts";

export const metadata = { title: "Categorías de beneficios" };

export default function Page() {
  return (
    <SectionPage title={metadata.title}>
      <ul className="divide-y divide-[var(--line)]">
        {Object.entries(topicLabels).map(([topic, label]) => (
          <li className="py-3" key={topic}>
            <Link href={`/beneficios?tema=${topic}`} prefetch={false} className="font-semibold text-[var(--green)] underline underline-offset-4">{label}</Link>
          </li>
        ))}
      </ul>
    </SectionPage>
  );
}
