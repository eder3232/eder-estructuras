"use client";

import type { ReactNode } from "react";
import { useAtomValue, type Atom } from "jotai";

import { visibleIssues, type DomainError, type DomainIssue } from "./errors-panel";
import { HighlightProvider } from "./highlight";

/**
 * El `HighlightProvider` de una página de sistema, con las filas que tienen un
 * error o un aviso ya marcadas (en la tabla y en el dibujo).
 *
 * Lee el átomo de resultados acá y no en la página: los `children` llegan
 * como props, así que un cambio de resultados vuelve a dibujar este
 * componente y no la página entera.
 */
export function ResultsHighlightProvider({
  atomResults,
  children,
}: {
  atomResults: Atom<{ status: string; warnings?: DomainIssue[]; errors?: DomainError[] }>;
  children: ReactNode;
}) {
  const results = useAtomValue(atomResults);
  return <HighlightProvider flagged={visibleIssues(results)}>{children}</HighlightProvider>;
}
