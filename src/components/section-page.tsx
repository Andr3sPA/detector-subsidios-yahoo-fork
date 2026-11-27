import type { ReactNode } from "react";

export function SectionPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="max-w-3xl">
      <h1 className="display-title">{title}</h1>
      <div className="mt-6 rounded-xl border border-[var(--line)] bg-[#fffdf8] p-6 text-lg leading-relaxed text-[var(--muted)]">
        {children}
      </div>
    </section>
  );
}
