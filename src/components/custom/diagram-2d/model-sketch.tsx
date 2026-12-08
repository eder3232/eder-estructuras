"use client";

import type { DofOrderEntry } from "@/lib/engine";
import { SchemaDiagram } from "./schema-diagram";
import type { DiagramSupport } from "./types";

export interface SketchNode {
  id: string;
  name: string;
  x: number;
  z: number;
  restrainedX: boolean;
  restrainedZ: boolean;
  restrainedR?: boolean;
}

/**
 * El modelo dibujado chico, sin cargas, para acompañar una matriz del
 * procedimiento: el paso del ensamblaje, la numeración de los GDL, la celda de
 * `K` que se está mirando.
 */
export function ModelSketch({
  nodes,
  elements,
  highlight,
  onHighlight,
  nodeNotes,
  className = "h-56 w-56 md:h-56 md:w-56",
}: {
  nodes: readonly SketchNode[];
  elements: readonly { id: string; name: string; fromNodeId: string; toNodeId: string }[];
  highlight?: { nodeIds: string[]; elementIds: string[] } | null;
  onHighlight?: (highlight: { nodeIds: string[]; elementIds: string[] } | null) => void;
  nodeNotes?: ReadonlyMap<string, string>;
  className?: string;
}) {
  const supports: DiagramSupport[] = nodes
    .filter((n) => n.restrainedX || n.restrainedZ || n.restrainedR)
    .map((n) => ({
      nodeId: n.id,
      x: n.x,
      z: n.z,
      restrainedX: n.restrainedX,
      restrainedZ: n.restrainedZ,
      restrainedRotation: n.restrainedR,
    }));
  return (
    <SchemaDiagram
      nodes={[...nodes]}
      elements={[...elements]}
      supports={supports}
      forces={[]}
      highlight={highlight}
      onHighlight={onHighlight}
      nodeNotes={nodeNotes}
      className={className}
    />
  );
}

/**
 * Los números de los grados de libertad de cada nudo —su posición en `K`, la
 * misma de la tabla «Posición» (desde 0)— en el orden de sus ejes: `"2,3"` en
 * una armadura, `"3,4,5"` en un pórtico. Siguen el orden elegido
 * («restringidos arriba» los renumera).
 */
export function dofNotes(dofOrder: readonly DofOrderEntry[]): Map<string, string> {
  const byNode = new Map<string, [number, number][]>();
  for (const entry of dofOrder) {
    byNode.set(entry.nodeId, [...(byNode.get(entry.nodeId) ?? []), [entry.localDof, entry.globalIndex]]);
  }
  return new Map(
    [...byNode].map(([nodeId, dofs]) => [
      nodeId,
      dofs
        .sort((a, b) => a[0] - b[0])
        .map(([, n]) => n)
        .join(","),
    ]),
  );
}
