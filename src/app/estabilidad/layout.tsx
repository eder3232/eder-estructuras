import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Estabilidad | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Estabilidad",
  description: "Por qué la matriz de rigidez es singular, qué hacen los apoyos y cómo se reconoce un mecanismo.",
  alternates: { canonical: "/estabilidad" },
};

export default function Layout({ children }: LayoutProps<"/estabilidad">) {
  return children;
}
