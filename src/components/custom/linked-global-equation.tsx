"use client";

import { useState, type ReactNode } from "react";

import { cellContributions, type AssemblyResult, type DofOrderEntry, type SolveResult } from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { useDecimals } from "./decimals-scope";
import { GlobalEquation } from "./global-equation";
import { useHighlight, useSetHighlight } from "./highlight";

interface LinkedElement {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
}

/** El `Math` de JS (en este módulo no hay componente de KaTeX que lo tape, pero se lee igual que en los otros). */
const globalMath = globalThis.Math;

/**
 * La ecuación global con el vínculo **matriz ↔ modelo en los dos sentidos**:
 *
 * - **celda → barras** (N4): una celda de `K` enciende las barras que aportan
 *   ahí, con cuánto aporta cada una;
 * - **barra → celdas**: elegir una barra resalta en `K` las celdas donde cae su
 *   matriz — las filas y columnas de sus nudos, y ninguna otra.
 *
 * Genérico desde el sprint 5 (estaba solo en `/armaduras-2d`): el dibujo es
 * opcional (`sketch`), así que `/armaduras-3d` lo usa con la lista de barras.
 */
export function LinkedGlobalEquation({
  assembly,
  solved,
  labelOf,
  forceOf,
  elements,
  sketch,
}: {
  assembly: AssemblyResult;
  solved: SolveResult;
  labelOf: (entry: DofOrderEntry) => string;
  forceOf: (entry: DofOrderEntry) => number;
  elements: readonly LinkedElement[];
  /** El modelo dibujado chico: recibe qué señalar y avisa qué barra se tocó. */
  sketch?: (props: {
    highlight: { nodeIds: string[]; elementIds: string[] } | null;
    onPick: (elementId: string | null) => void;
  }) => ReactNode;
}) {
  const { dofOrder, steps } = assembly;
  const setHighlight = useSetHighlight();
  const highlight = useHighlight();
  const [cell, setCell] = useState<[number, number] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const elementNodeIds = elements.map((e) => ({ id: e.id, nodeIds: [e.fromNodeId, e.toNodeId] }));
  const pickedElement = elements.find((e) => e.id === picked);

  const pickedDofs = picked ? [...new Set(steps.find((s) => s.elementId === picked)?.dofs ?? [])] : [];
  const highlightCells = pickedDofs.flatMap((r) => pickedDofs.map((c) => [r, c] as [number, number]));

  const pick = (id: string | null) => {
    const next = id === picked ? null : id;
    setPicked(next);
    const element = elements.find((e) => e.id === next);
    setHighlight(element ? { nodeIds: [element.fromNodeId, element.toNodeId], elementIds: [element.id] } : null);
  };

  const label = (index: number) => labelOf(dofOrder[index]);

  return (
    <GlobalEquation
      assembly={assembly}
      solved={solved}
      labelOf={labelOf}
      forceOf={forceOf}
      highlightCells={highlightCells}
      onCellHover={(hovered) => {
        setCell(hovered);
        if (!hovered) {
          const element = pickedElement;
          return setHighlight(element ? { nodeIds: [element.fromNodeId, element.toNodeId], elementIds: [element.id] } : null);
        }
        const [row, col] = hovered;
        setHighlight({
          nodeIds: [dofOrder[row].nodeId, dofOrder[col].nodeId],
          elementIds: cellContributions(steps, elementNodeIds, dofOrder, row, col).map((c) => c.elementId),
        });
      }}
    >
      <div className="flex flex-wrap items-start gap-4 rounded-md border border-dashed p-3">
        {sketch?.({ highlight, onPick: pick })}
        <div className="flex max-w-md flex-col gap-2 text-sm">
          <CellReadout assembly={assembly} cell={cell} elements={elements} elementNodeIds={elementNodeIds} label={label} />
          <div className="flex flex-col gap-1">
            <p className="mb-0 text-xs text-muted-foreground">
              Y al revés: elegí una barra{sketch ? " (acá o en el dibujo)" : ""} y se resaltan en{" "}
              <span className="italic">K</span> las celdas donde cae su matriz.
            </p>
            {elements.length <= 60 && (
              <div className="flex flex-wrap gap-1">
                {elements.map((e) => (
                  <Button
                    key={e.id}
                    size="sm"
                    variant={e.id === picked ? "default" : "outline"}
                    className="h-7 px-2"
                    onClick={() => pick(e.id)}
                    aria-pressed={e.id === picked}
                  >
                    {e.name}
                  </Button>
                ))}
              </div>
            )}
            {pickedElement && (
              <p className="mb-0 text-xs">
                <span className="font-medium">{pickedElement.name}</span> suma en las filas y columnas{" "}
                <span className="font-medium">{pickedDofs.map(label).join(", ")}</span>: {highlightCells.length}{" "}
                celdas de {dofOrder.length * dofOrder.length}. Las demás no las toca.
              </p>
            )}
          </div>
        </div>
      </div>
    </GlobalEquation>
  );
}

/**
 * De dónde sale el número de la celda que tiene el mouse (o el dedo) encima:
 * una barra aporta a `K[i][j]` solo si toca los dos nudos, el de la fila y el
 * de la columna. Por eso los ceros de la matriz global son pares de nudos que
 * ninguna barra conecta.
 */
function CellReadout({
  assembly,
  cell,
  elements,
  elementNodeIds,
  label,
}: {
  assembly: AssemblyResult;
  cell: [number, number] | null;
  elements: readonly LinkedElement[];
  elementNodeIds: { id: string; nodeIds: string[] }[];
  label: (index: number) => string;
}) {
  const decimals = useDecimals();
  if (cell === null) {
    return (
      <p className="mb-0 text-muted-foreground">
        <span className="font-medium text-foreground">Tocá una celda de K</span> y acá se ve de dónde sale ese
        número: una barra aporta a una celda solo si toca <span className="italic">los dos</span> nudos, el de la
        fila y el de la columna. Por eso los ceros son pares de nudos que ninguna barra conecta.
      </p>
    );
  }
  const contributions = cellContributions(assembly.steps, elementNodeIds, assembly.dofOrder, cell[0], cell[1]);
  return (
    <div className="flex flex-col gap-1">
      <p className="mb-0">
        Celda{" "}
        <span className="font-medium">
          {label(cell[0])} · {label(cell[1])}
        </span>
        {contributions.length === 0 ? (
          <>
            : <span className="font-medium text-foreground">ninguna barra conecta esos dos nudos</span>, así que vale
            cero. No es que la cuenta diera cero — es que no hay nada que sumar.
          </>
        ) : (
          <> — le aportan {contributions.length === 1 ? "una barra" : `${contributions.length} barras`}:</>
        )}
      </p>
      {contributions.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-muted-foreground">
          {contributions.map((c) => (
            <li key={c.elementId} className="tabular-nums">
              <span className="font-medium text-foreground">
                {elements.find((e) => e.id === c.elementId)?.name ?? c.elementId}
              </span>
              : {c.value.toFixed(decimals)}
              {globalMath.abs(c.value) < 1e-9 && (
                <span className="ml-1 italic">— toca los dos nudos, pero no tiene rigidez en esa dirección</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
