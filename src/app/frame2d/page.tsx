"use client";

import { ResultsHighlightProvider } from "@/components/custom/results-highlight-provider";
import { SystemTabs } from "@/components/custom/system-tabs";
import { EditorProvider } from "@/components/custom/editor/structure-editor";
import { UnitsNote } from "@/components/custom/units-note";
import { Skeleton } from "@/components/ui/skeleton";
import { useHydrated } from "@/hooks/use-hydrated";
import { Classification } from "./components/classification";
import { ElementTable } from "./components/element-table";
import { ErrorsPanel } from "./components/errors-panel";
import { ExcelExportButton } from "./components/excel-export-button";
import { FemTable } from "./components/fem-table";
import { LoadTable } from "./components/load-table";
import { ExamplesMenu, ModelPersistence, ModelTools, ResetModelButton } from "./components/model-persistence";
import { NodeTable } from "./components/node-table";
import { ResultsPanel } from "./components/results-panel";
import { ModelEditor } from "./components/model-editor";
import { frame2DModelView } from "./frame2d-view";

/**
 * El lugar que va a ocupar algo que todavía no se puede dibujar. El modelo
 * vive en `localStorage`, que en el servidor no existe: hasta hidratar solo se
 * podría mostrar el ejemplo inicial, y verlo cambiar al modelo del alumno se lee
 * como «se perdió mi trabajo». Igual que en los otros sistemas.
 */
function Reserved({ className }: { className: string }) {
  return <Skeleton className={`rounded-md ${className}`} aria-hidden />;
}

export default function Frame2DPage() {
  const hydrated = useHydrated();

  return (
    // Tan ancha como las otras tres (`max-w-[84rem]`): la tabla de cargas tiene
    // trece columnas y las matrices de una barra son de 6×6. La prosa tiene
    // techo propio. El proveedor de resaltado envuelve la página porque el
    // vínculo tabla ↔ esquema (N3) cruza las tablas de arriba con el dibujo.
    <ResultsHighlightProvider atomResults={frame2DModelView.atomResults}>
      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-8 px-6 py-10">
        {/* Guarda el modelo en cada cambio. No dibuja nada. */}
        <ModelPersistence />

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">Pórticos 2D</h1>
              <p className="max-w-3xl text-sm text-muted-foreground">
                Pórticos planos — 3 grados de libertad por nudo (x, z y giro). A diferencia de una armadura, cada barra
                resiste flexión además de fuerza axial, así que su rigidez depende del momento de inercia de la sección
                y no solo del área.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ExamplesMenu />
              <ResetModelButton />
              {hydrated && <ExcelExportButton />}
              {/* El historial arranca con el modelo ya leído: antes de hidratar no hay nada que deshacer. */}
              {hydrated && <ModelTools />}
            </div>
          </div>
          <UnitsNote example={FRAME_EXAMPLE} mixing={FRAME_MIXING} />
        </div>

        <SystemTabs
          model={
            // Dibujo y tablas abren el mismo inspector: «Editar» en una fila o tocar en el dibujo.
            <EditorProvider>
            <div className="flex flex-col gap-8">
              {/* En la PC el esquema va al lado de las tablas y se queda a la
                  vista al bajar; en el celular va arriba. */}
              <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_28rem] xl:items-start">
                <div className="flex flex-col gap-4 xl:sticky xl:top-16 xl:order-last">
                  <h2 className="text-lg font-semibold">Esquema</h2>
                  {hydrated ? <ModelEditor /> : <Reserved className="aspect-square w-full max-w-[500px]" />}
                </div>
                <div className="flex min-w-0 flex-col gap-8">
                  {hydrated && <ErrorsPanel />}
                  <div className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold">Nudos</h2>
                    {hydrated ? <NodeTable /> : <Reserved className="h-[25rem] w-full" />}
                  </div>
                  <div className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold">Barras</h2>
                    {hydrated ? <ElementTable /> : <Reserved className="h-[22rem] w-full" />}
                  </div>
                  <div className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold">Clasificación</h2>
                    {hydrated ? <Classification /> : <Reserved className="h-40 w-full max-w-3xl" />}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <h2 className="text-lg font-semibold">Cargas en barras</h2>
                {hydrated ? (
                  <>
                    <LoadTable />
                    <h3 className="font-semibold">Momentos de empotramiento perfecto (FEM) por barra</h3>
                    <FemTable />
                  </>
                ) : (
                  <Reserved className="h-[28rem] w-full" />
                )}
              </div>
            </div>
            </EditorProvider>
          }
          // El título y los controles viven adentro del panel (dependen de si hay
          // resultados); mientras no hidrata, alguien tiene que reservar el lugar.
          results={hydrated ? <ResultsPanel /> : <Reserved className="h-96 w-full" />}
          procedure={hydrated ? <ResultsPanel /> : <Reserved className="h-96 w-full" />}
        />
      </div>
    </ResultsHighlightProvider>
  );
}

const strong = (text: string) => <span className="font-medium text-foreground">{text}</span>;

/** Un pórtico suma inercias, momentos y giros a lo que tiene una armadura: son los que se mezclan. */
const FRAME_EXAMPLE = (
  <>
    Si trabajás en {strong("tonf")} y {strong("m")}: <span className="italic">E</span> va en tonf/m², las coordenadas
    en m, el área en m², la inercia en m⁴, las cargas puntuales en tonf, las distribuidas en tonf/m y los momentos en
    tonf·m — y obtenés {strong("desplazamientos en m")}, {strong("giros en radianes")} y{" "}
    {strong("momentos en tonf·m")}.
  </>
);

const FRAME_MIXING = (
  <>
    El error más común no es equivocarse de sistema: es <span className="font-medium">mezclar</span>. En pórticos el
    clásico es la <span className="italic">inercia</span> en cm⁴ —como viene en las tablas de perfiles— con las
    coordenadas en metros: el error es de un factor de 10⁸, y {strong("el programa no puede detectarlo")}, porque
    para él son números válidos.
  </>
);
