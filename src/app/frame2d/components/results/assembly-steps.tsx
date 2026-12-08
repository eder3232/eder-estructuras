import type { AssemblyResult } from "@/lib/engine";
import { AssemblySteps as GenericAssemblySteps } from "@/components/custom/assembly-steps";
import { ModelSketch, dofNotes } from "@/components/custom/diagram-2d/model-sketch";
import type { ElementRow } from "../../store/elements";
import { dofLabels, type NodeRow } from "../../store/nodes";

interface AssemblyStepsProps {
  steps: AssemblyResult["steps"];
  dofOrder: AssemblyResult["dofOrder"];
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
}

/**
 * El ensamblaje genérico (`custom/assembly-steps.tsx`, el de los otros tres
 * sistemas, cerrado pasados 12 pasos) con los tres grados de libertad de un
 * nudo de pórtico. Reemplaza a la versión propia, que mostraba todos los pasos
 * abiertos.
 */
export function AssemblySteps({ steps, dofOrder, elements, nodesById }: AssemblyStepsProps) {
  const labels = dofOrder.map(
    (entry) => `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${dofLabels[entry.localDof]}`,
  );
  const elementsById = new Map(elements.map((e) => [e.id, e]));
  // Bajo cada nudo, sus posiciones en K: se ve adónde van los números del paso.
  const notes = dofNotes(dofOrder);

  return (
    <GenericAssemblySteps
      steps={steps}
      labels={labels}
      diagram={(step) => {
        const element = elementsById.get(step.elementId);
        return (
          <ModelSketch
            nodes={[...nodesById.values()]}
            elements={elements}
            highlight={element && { nodeIds: [element.fromNodeId, element.toNodeId], elementIds: [element.id] }}
            nodeNotes={notes}
          />
        );
      }}
      describe={(step) => {
        const element = elementsById.get(step.elementId);
        const from = element ? (nodesById.get(element.fromNodeId)?.name ?? "?") : "?";
        const to = element ? (nodesById.get(element.toNodeId)?.name ?? "?") : "?";
        return (
          <>
            barra {element?.name ?? step.elementId} conecta {from}↔{to} → aporta en las posiciones x/z/θ de {from} y{" "}
            {to}.
          </>
        );
      }}
    />
  );
}
