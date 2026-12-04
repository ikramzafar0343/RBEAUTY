import type { ReactNode } from "react";

/** Numbered section of a legal page. */
export function PolicySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="legal-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
