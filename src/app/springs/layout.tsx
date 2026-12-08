import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Resortes | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Resortes",
  description: "Sistema de resortes 1D por el método matricial de rigideces: matrices locales, ensamblaje, partición y solución paso a paso.",
  alternates: { canonical: "/springs" },
};

export default function Layout({ children }: LayoutProps<"/springs">) {
  return children;
}
