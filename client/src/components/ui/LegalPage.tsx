import type { ReactNode } from 'react';

export interface LegalSection {
  title: string;
  body: ReactNode;
}

export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <header>
        <h1 className="font-serif text-4xl text-ink sm:text-5xl">{title}</h1>
        <p className="mt-4 text-sm text-muted">Last updated 6 December 2026</p>
        <p className="mt-6 text-lg leading-relaxed text-muted">{intro}</p>
      </header>
      <div className="mt-10 space-y-8">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="font-serif text-2xl text-ink">{s.title}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted">{s.body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
