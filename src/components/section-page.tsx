import type { ReactNode } from "react";

export function SectionPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="max-w-3xl">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <div className="mt-6 rounded-2xl border border-[var(--line)] bg-white p-6 text-lg leading-relaxed text-[var(--muted)]">
        {children}
      </div>
    </section>
  );
}
