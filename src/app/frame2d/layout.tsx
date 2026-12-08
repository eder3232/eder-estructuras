import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Pórticos 2D | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Pórticos 2D",
  description: "Pórticos planos por el método matricial de rigideces: cargas en barras, FEM, diagramas N, V y M y deformada, paso a paso.",
  alternates: { canonical: "/frame2d" },
};

export default function Layout({ children }: LayoutProps<"/frame2d">) {
  return children;
}
