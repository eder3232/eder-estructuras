import type { Metadata } from "next";

/**
 * Existe solo por la metadata: la página es un client component y no puede
 * exportarla. El título sale como «Armaduras 3D | Eder Estructuras» por el
 * `template` del layout raíz.
 */
export const metadata: Metadata = {
  title: "Armaduras 3D",
  description: "Armaduras espaciales por el método matricial de rigideces, con visor 3D, ensamblaje, partición y fuerzas axiales paso a paso.",
  alternates: { canonical: "/armaduras-3d" },
};

export default function Layout({ children }: LayoutProps<"/armaduras-3d">) {
  return children;
}
