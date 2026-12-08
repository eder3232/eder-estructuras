import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Armaduras 2D | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Armaduras 2D",
  description: "Armaduras planas por el método matricial de rigideces: transformación, ensamblaje, partición, fuerzas axiales y deformada, paso a paso.",
  alternates: { canonical: "/armaduras-2d" },
};

export default function Layout({ children }: LayoutProps<"/armaduras-2d">) {
  return children;
}
