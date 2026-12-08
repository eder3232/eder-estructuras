import type { AssemblyResult, SolveResult } from "@/lib/engine";
import { ModelSketch } from "@/components/custom/diagram-2d/model-sketch";
import { LinkedGlobalEquation } from "@/components/custom/linked-global-equation";
import type { ElementRow } from "../../store/elements";
import type { NodeRow } from "../../store/nodes";

interface GlobalEquationProps {
  assembly: AssemblyResult;
  solved: SolveResult;
  nodesById: Map<string, NodeRow>;
  elements: ElementRow[];
}

const AXIS_LABEL = ["x", "z"];

/**
 * La ecuación global con los dos ejes de la armadura y el vínculo matriz ↔
 * modelo en los dos sentidos (`custom/linked-global-equation.tsx`).
 *
 * El dibujo va **al lado de la matriz** y no se reusa el de arriba de la
 * página: cuando se mira una celda de la sección 2, el esquema del encabezado
 * quedó a mil píxeles de scroll. Un resaltado que no se mira no existe.
 */
export function GlobalEquation({ assembly, solved, nodesById, elements }: GlobalEquationProps) {
  return (
    <LinkedGlobalEquation
      assembly={assembly}
      solved={solved}
      labelOf={(entry) => `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${AXIS_LABEL[entry.localDof]}`}
      forceOf={(entry) => {
        const node = nodesById.get(entry.nodeId)!;
        return entry.localDof === 0 ? node.forceX : node.forceZ;
      }}
      elements={elements}
      sketch={({ highlight, onPick }) => (
        <ModelSketch
          nodes={[...nodesById.values()]}
          elements={elements}
          highlight={highlight}
          onHighlight={(h) => h?.elementIds[0] && onPick(h.elementIds[0])}
        />
      )}
    />
  );
}
