import Link from "next/link";

const sections = [
  { href: "/categorias", label: "Categorías", body: "Consulta los temas del directorio." },
  { href: "/calendario", label: "Calendario", body: "Revisa el espacio para aperturas y fechas límite." },
  { href: "/departamentos", label: "Explorador territorial", body: "Consulta la cobertura por departamento y municipio." },
];

export default function Home() {
  return (
    <>
      <section className="rounded-3xl bg-[#133f36] px-6 py-12 text-white sm:px-12 sm:py-18">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">Beneficios públicos en Colombia</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#dbf2e8]">El directorio está en preparación. Las oportunidades se publicarán junto con sus fuentes oficiales y requisitos verificables.</p>
        <Link href="/beneficios" className="mt-7 inline-flex rounded-xl bg-[#daf0e5] px-5 py-3 font-semibold text-[#133f36]">Ver directorio</Link>
      </section>
      <section aria-label="Formas de explorar" className="mt-8 grid gap-4 md:grid-cols-3">
        {sections.map(({ href, label, body }) => (
          <Link key={href} href={href} className="rounded-2xl border border-[var(--line)] bg-white p-6 hover:border-[var(--green)]">
            <h2 className="text-xl font-semibold text-[var(--green)]">{label}</h2>
            <p className="mt-2 text-[var(--muted)]">{body}</p>
          </Link>
        ))}
      </section>
    </>
  );
}
