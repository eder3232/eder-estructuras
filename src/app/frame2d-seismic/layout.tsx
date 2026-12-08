import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Pórticos con sismo | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Pórticos con sismo",
  description: "Pórticos planos con análisis sísmico E.030 (2026): cortante basal, rigidez lateral, derivas, combinaciones E.060 y envolvente.",
  alternates: { canonical: "/frame2d-seismic" },
};

export default function Layout({ children }: LayoutProps<"/frame2d-seismic">) {
  return children;
}
