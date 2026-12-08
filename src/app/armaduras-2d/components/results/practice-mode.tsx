"use client";

import { useState } from "react";
import { useAtomValue } from "jotai";

import { TrussElement2D, type AssemblyResult, type SolveResult } from "@/lib/engine";
import { cellKey, type CellKey } from "@/components/custom/matrix-quiz-check";
import { PositionsQuiz, ValuesQuiz } from "@/components/custom/matrix-quiz";
import {
  AssemblyCellExercise,
  DofNumberingExercise,
  RandomBarExercise,
  SolutionExercise,
  trussCellHelp,
} from "@/components/custom/practice-exercises";
import { PracticeHub } from "@/components/custom/practice-hub";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { atomRestrainedFirst } from "../../store/dof-order";
import type { ElementRow } from "../../store/elements";
import type { NodeRow } from "../../store/nodes";

interface PracticeModeProps {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  assembly: AssemblyResult;
  solved: SolveResult;
}

const AXIS_LABEL = ["x", "z"];

/**
 * El modo práctica de `/armaduras-2d`: lo que se hace en el pizarrón, en orden
 * —numerar, la matriz de una barra, sumarla en `K`, resolver— y una barra al
 * azar para practicar sin el modelo. Cada ejercicio corrige **explicando** el
 * error, tiene pistas, y lo resuelto queda marcado (sin puntaje).
 */
export function PracticeMode({ elements, nodesById, assembly, solved }: PracticeModeProps) {
  const restrainedFirst = useAtomValue(atomRestrainedFirst);
  const labelOf = (entry: AssemblyResult["dofOrder"][number]) =>
    `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${AXIS_LABEL[entry.localDof]}`;

  return (
    <PracticeHub
      system="armaduras-2d"
      exercises={[
        {
          id: "barra",
          label: "Una barra",
          render: (solve, isSolved) => (
            <BarExercise elements={elements} nodesById={nodesById} assembly={assembly} solve={solve} isSolved={isSolved} />
          ),
        },
        {
          id: "numeracion",
          label: "Numerar",
          render: (solve, isSolved) => (
            <DofNumberingExercise
              dofOrder={assembly.dofOrder}
              nodes={[...nodesById.values()]}
              axes={AXIS_LABEL}
              restrainedFirst={restrainedFirst}
              onSolved={() => solve(restrainedFirst ? "arriba" : "tabla")}
              solved={isSolved(restrainedFirst ? "arriba" : "tabla")}
            />
          ),
        },
        {
          id: "ensamblaje",
          label: "Sumar en K",
          render: (solve, isSolved) => (
            <AssemblyCellExercise assembly={assembly} labelOf={labelOf} elements={elements} onSolved={solve} isSolved={isSolved} />
          ),
        },
        {
          id: "solucion",
          label: "Resolver",
          render: (solve, isSolved) => (
            <SolutionExercise
              assembly={assembly}
              solved={solved}
              labelOf={labelOf}
              onSolved={() => solve("uf")}
              isSolved={isSolved("uf")}
            />
          ),
        },
        {
          id: "azar",
          label: "Al azar",
          render: (solve, isSolved) => <RandomBarExercise kind="truss" onSolved={solve} isSolved={isSolved} />,
        },
      ]}
    />
  );
}

function BarExercise({
  elements,
  nodesById,
  assembly,
  solve,
  isSolved,
}: {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  assembly: AssemblyResult;
  solve: (key: string) => void;
  isSolved: (key: string) => boolean;
}) {
  const [elementId, setElementId] = useState(elements[0]?.id ?? "");
  const element = elements.find((e) => e.id === elementId) ?? elements[0];
  const from = element ? nodesById.get(element.fromNodeId) : undefined;
  const to = element ? nodesById.get(element.toNodeId) : undefined;
  if (!element || !from || !to) return null;

  const globalLabels = assembly.dofOrder.map(
    (entry) => `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${AXIS_LABEL[entry.localDof]}`,
  );
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const help = trussCellHelp((element.area * element.elasticity) / length, (to.x - from.x) / length, (to.z - from.z) / length);
  const labels = [`${from.name}x`, `${from.name}z`, `${to.name}x`, `${to.name}z`];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Barra:</span>
        <Select value={element.id} onValueChange={setElementId}>
          <SelectTrigger size="sm" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {elements.map((row) => {
              const a = nodesById.get(row.fromNodeId)?.name ?? "?";
              const b = nodesById.get(row.toNodeId)?.name ?? "?";
              const done = isSolved(`pos-${row.id}`) && isSolved(`k-${row.id}`);
              return (
                <SelectItem key={row.id} value={row.id}>
                  {done ? "✓ " : ""}
                  {row.name} ({a}↔{b})
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <PositionsQuiz
        key={`pos-${element.id}`}
        labels={globalLabels}
        expected={positionsOf(assembly, element)}
        title={`¿Dónde aporta ${element.name}?`}
        onSolved={() => solve(`pos-${element.id}`)}
      />

      <ValuesQuiz
        key={`val-${element.id}`}
        rowLabels={labels}
        colLabels={labels}
        expected={stiffnessOf(element, from, to)}
        title={`La matriz de ${element.name} en ejes globales`}
        hint={help.hint}
        alternatives={help.alternatives}
        onSolved={() => solve(`k-${element.id}`)}
      />
    </div>
  );
}

/**
 * Las 16 posiciones de la matriz global donde una barra suma algo: el producto
 * cruzado de los 4 grados de libertad de sus dos nudos, sacados del `dofOrder`
 * real para que el ejercicio no se desincronice del ensamblaje.
 */
function positionsOf(assembly: AssemblyResult, element: ElementRow): CellKey[] {
  const indexOf = (nodeId: string, localDof: number) =>
    assembly.dofOrder.findIndex((e) => e.nodeId === nodeId && e.localDof === localDof);

  const dofs = [
    indexOf(element.fromNodeId, 0),
    indexOf(element.fromNodeId, 1),
    indexOf(element.toNodeId, 0),
    indexOf(element.toNodeId, 1),
  ].filter((i) => i >= 0);

  return dofs.flatMap((row) => dofs.map((col) => cellKey(row, col)));
}

function stiffnessOf(element: ElementRow, from: NodeRow, to: NodeRow): number[][] {
  try {
    return new TrussElement2D(
      element.id,
      { id: from.id, x: from.x, z: from.z },
      { id: to.id, x: to.x, z: to.z },
      element.area,
      element.elasticity,
    ).stiffness();
  } catch {
    return [[0]];
  }
}
