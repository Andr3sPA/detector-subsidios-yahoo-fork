import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Detector de Subsidios Colombia", template: "%s | Detector de Subsidios Colombia" },
  description: "Consulta oportunidades gubernamentales y sus requisitos oficiales en Colombia.",
};

const navigation = [
  ["/beneficios", "Beneficios"],
  ["/asistente", "Asistente"],
  ["/calendario", "Calendario"],
  ["/departamentos", "Territorios"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-CO">
      <body>
        <a href="#contenido" className="sr-only z-10 rounded bg-white px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
          Saltar al contenido
        </a>
        <header className="site-header">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-8">
            <Link href="/" className="site-brand"><span className="brand-mark" aria-hidden="true" />Detector de Subsidios</Link>
            <nav aria-label="Navegación principal" className="flex w-full flex-wrap gap-x-3 gap-y-1 text-sm font-semibold sm:w-auto sm:gap-x-5 sm:gap-y-2">
              {navigation.map(([href, label]) => (
                <Link key={href} href={href} prefetch={href === "/beneficios" || href === "/calendario" ? false : undefined} className="inline-flex min-h-11 items-center px-2 hover:underline">{label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="mx-auto min-h-[65vh] max-w-6xl px-5 py-10 sm:px-8 sm:py-16">{children}</main>
        <footer className="border-t border-[var(--line)]">
          <nav aria-label="Información del proyecto" className="mx-auto flex max-w-6xl flex-wrap gap-5 px-5 py-6 text-[var(--muted)] sm:px-8">
            <Link href="/fuentes" className="hover:underline">Fuentes</Link>
            <Link href="/metodologia" className="hover:underline">Metodología</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
