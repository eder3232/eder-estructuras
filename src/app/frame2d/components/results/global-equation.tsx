import type { AssemblyResult, SolveResult } from "@/lib/engine";
import { ModelSketch } from "@/components/custom/diagram-2d/model-sketch";
import { LinkedGlobalEquation } from "@/components/custom/linked-global-equation";
import type { ElementRow } from "../../store/elements";
import { dofLabels, forceFieldByAxis, nodeAxes, type NodeRow } from "../../store/nodes";

/**
 * La ecuación global con los tres grados de libertad de un nudo de pórtico y
 * el vínculo matriz ↔ modelo en los dos sentidos (N4, que hasta el sprint 5
 * era solo de `/armaduras-2d`).
 */
export function GlobalEquation({
  assembly,
  solved,
  nodesById,
  elements,
}: {
  assembly: AssemblyResult;
  solved: SolveResult;
  nodesById: Map<string, NodeRow>;
  elements: ElementRow[];
}) {
  return (
    <LinkedGlobalEquation
      assembly={assembly}
      solved={solved}
      labelOf={(entry) => `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${dofLabels[entry.localDof]}`}
      forceOf={(entry) => nodesById.get(entry.nodeId)![forceFieldByAxis[nodeAxes[entry.localDof]]]}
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
