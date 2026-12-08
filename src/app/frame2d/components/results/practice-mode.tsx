"use client";

import { useState } from "react";
import { useAtomValue } from "jotai";

import { FrameElement2D, type AssemblyResult, type SolveResult } from "@/lib/engine";
import { Math, MathBlock } from "@/components/custom/math";
import { cellKey, type CellKey } from "@/components/custom/matrix-quiz-check";
import { PositionsQuiz, ValuesQuiz } from "@/components/custom/matrix-quiz";
import {
  AssemblyCellExercise,
  DofNumberingExercise,
  RandomBarExercise,
  SolutionExercise,
  frameBlockHelp,
} from "@/components/custom/practice-exercises";
import { PracticeHub } from "@/components/custom/practice-hub";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFrame2DView } from "../../frame2d-view";
import { atomRestrainedFirst } from "../../store/dof-order";
import type { ElementRow } from "../../store/elements";
import { dofLabels, type NodeRow } from "../../store/nodes";

interface PracticeModeProps {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  assembly: AssemblyResult;
  solved: SolveResult;
}

/**
 * El modo práctica de `/frame2d`: numerar, el bloque de una barra, el FEM de
 * sus cargas, sumar en `K`, resolver, y una barra al azar. Corrige explicando
 * el error, con pistas, y lo resuelto queda marcado (sin puntaje).
 */
export function PracticeMode({ elements, nodesById, assembly, solved }: PracticeModeProps) {
  const restrainedFirst = useAtomValue(atomRestrainedFirst);
  const labelOf = (entry: AssemblyResult["dofOrder"][number]) =>
    `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${dofLabels[entry.localDof]}`;

  return (
    <PracticeHub
      system="frame2d"
      exercises={[
        {
          id: "barra",
          label: "Una barra",
          render: (solve, isSolved) => (
            <BarExercise elements={elements} nodesById={nodesById} assembly={assembly} solve={solve} isSolved={isSolved} />
          ),
        },
        {
          id: "fem",
          label: "FEM",
          render: (solve, isSolved) => (
            <FemExercise elements={elements} nodesById={nodesById} solve={solve} isSolved={isSolved} />
          ),
        },
        {
          id: "numeracion",
          label: "Numerar",
          render: (solve, isSolved) => (
            <DofNumberingExercise
              dofOrder={assembly.dofOrder}
              nodes={[...nodesById.values()]}
              axes={dofLabels}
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
          render: (solve, isSolved) => <RandomBarExercise kind="frame" onSolved={solve} isSolved={isSolved} />,
        },
      ]}
    />
  );
}

function ElementSelect({
  elements,
  nodesById,
  value,
  onChange,
  done,
}: {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  value: string;
  onChange: (id: string) => void;
  done: (id: string) => boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">Barra:</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger size="sm" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {elements.map((row) => (
            <SelectItem key={row.id} value={row.id}>
              {done(row.id) ? "✓ " : ""}
              {row.name} ({nodesById.get(row.fromNodeId)?.name ?? "?"}↔{nodesById.get(row.toNodeId)?.name ?? "?"})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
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
    (entry) => `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${dofLabels[entry.localDof]}`,
  );
  const length = globalThis.Math.hypot(to.x - from.x, to.z - from.z);
  const help = frameBlockHelp(
    length,
    element.area * element.elasticity,
    element.elasticity * element.inertia,
    (to.x - from.x) / length,
    (to.z - from.z) / length,
  );

  return (
    <div className="flex flex-col gap-4">
      <ElementSelect
        elements={elements}
        nodesById={nodesById}
        value={element.id}
        onChange={setElementId}
        done={(id) => isSolved(`pos-${id}`) && isSolved(`k-${id}`)}
      />
      <PositionsQuiz
        key={`pos-${element.id}`}
        labels={globalLabels}
        expected={positionsOf(assembly, element)}
        title={`¿Dónde aporta ${element.name}?`}
        onSolved={() => solve(`pos-${element.id}`)}
      />

      {/* La fórmula va afuera del ejercicio y no en su `instruction`: la
          instrucción va dentro de un `<p>`, y un bloque de KaTeX es un `div`
          (lo marcó la consola como error de hidratación). */}
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>
          El bloque del nudo de origen en ejes globales sale de <Math tex="T^{T} k\, T" />, con{" "}
          <Math tex="c = \Delta x/L" /> y <Math tex="s = \Delta z/L" />:
        </span>
        <MathBlock tex="K_{ii} = \def\arraystretch{2.2}\begin{bmatrix} \frac{EA}{L}c^2 + \frac{12EI}{L^3}s^2 & \left(\frac{EA}{L} - \frac{12EI}{L^3}\right)cs & -\frac{6EI}{L^2}s \\ \left(\frac{EA}{L} - \frac{12EI}{L^3}\right)cs & \frac{EA}{L}s^2 + \frac{12EI}{L^3}c^2 & \frac{6EI}{L^2}c \\ -\frac{6EI}{L^2}s & \frac{6EI}{L^2}c & \frac{4EI}{L} \end{bmatrix}" />
      </div>

      <ValuesQuiz
        key={`val-${element.id}`}
        rowLabels={dofLabels.map((axis) => `${from.name}${axis}`)}
        colLabels={dofLabels.map((axis) => `${from.name}${axis}`)}
        expected={originBlockOf(element, from, to)}
        title={`El bloque de ${from.name} en la matriz de ${element.name}`}
        instruction={
          <>
            completá el bloque de 3×3 del nudo de origen con la fórmula de arriba. En una barra horizontal o vertical la
            mitad de los términos se van. Podés escribir la cuenta (<code className="text-xs">4*2e7*0.0031/5</code>) en
            vez del resultado.
          </>
        }
        hint={help.hint}
        alternatives={help.alternatives}
        onSolved={() => solve(`k-${element.id}`)}
      />
    </div>
  );
}

/**
 * Los momentos y fuerzas de empotramiento perfecto de una barra cargada, en
 * ejes locales: lo que la tabla de FEM del libro da para cada carga, sumado.
 */
function FemExercise({
  elements,
  nodesById,
  solve,
  isSolved,
}: {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  solve: (key: string) => void;
  isSolved: (key: string) => boolean;
}) {
  const { atomMemberLoads } = useFrame2DView();
  const { fem, loadsByElement } = useAtomValue(atomMemberLoads);
  const loaded = elements.filter((e) => !e.manualFem && (loadsByElement.get(e.id)?.length ?? 0) > 0 && fem.has(e.id));
  const [elementId, setElementId] = useState(loaded[0]?.id ?? "");
  const element = loaded.find((e) => e.id === elementId) ?? loaded[0];
  if (!element) {
    return (
      <p className="text-sm text-muted-foreground">
        Ninguna barra tiene cargas en «Cargas en barras». Agregale una a una barra y volvé.
      </p>
    );
  }
  const { from, to } = fem.get(element.id)!;
  const a = nodesById.get(element.fromNodeId)?.name ?? "i";
  const b = nodesById.get(element.toNodeId)?.name ?? "j";
  const rows = [`N ${a}`, `V ${a}`, `M ${a}`, `N ${b}`, `V ${b}`, `M ${b}`];

  return (
    <div className="flex flex-col gap-3">
      <ElementSelect
        elements={loaded}
        nodesById={nodesById}
        value={element.id}
        onChange={setElementId}
        done={(id) => isSolved(id)}
      />
      <ValuesQuiz
        key={element.id}
        rowLabels={rows}
        colLabels={["FEM"]}
        expected={[[from.axial], [from.shear], [from.moment], [to.axial], [to.shear], [to.moment]]}
        title={`El FEM de ${element.name}`}
        instruction="las fuerzas y momentos de empotramiento perfecto de sus cargas, en ejes locales de la barra (con su signo), sumando las de cada carga."
        hint={(row) =>
          row % 3 === 2 ? (
            <>
              en una carga repartida uniforme <span className="font-mono">w·L²/12</span> (positivo en un extremo y
              negativo en el otro); una puntual en el centro, <span className="font-mono">P·L/8</span>; una puntual
              cualquiera, <span className="font-mono">P·a·b²/L²</span> y <span className="font-mono">P·a²·b/L²</span>.
            </>
          ) : row % 3 === 1 ? (
            <>
              el corte: repartida uniforme <span className="font-mono">w·L/2</span> en cada extremo; puntual en el centro,{" "}
              <span className="font-mono">P/2</span>; con momentos distintos en los extremos se reparte desigual.
            </>
          ) : (
            <>
              el axial solo aparece con cargas a lo largo de la barra (dirección «axial», o una global en una barra
              inclinada): repartida uniforme, <span className="font-mono">w·L/2</span>.
            </>
          )
        }
        alternatives={(row) =>
          row % 3 === 2
            ? [{ value: (fem.get(element.id)![row < 3 ? "from" : "to"].moment * 12) / 8, reason: "w·L²/8 es el momento máximo de la viga simplemente apoyada, no el de empotramiento (w·L²/12)." }]
            : []
        }
        onSolved={() => solve(element.id)}
      />
    </div>
  );
}

function positionsOf(assembly: AssemblyResult, element: ElementRow): CellKey[] {
  const indexOf = (nodeId: string, localDof: number) =>
    assembly.dofOrder.findIndex((e) => e.nodeId === nodeId && e.localDof === localDof);
  const dofs = [element.fromNodeId, element.toNodeId]
    .flatMap((nodeId) => [0, 1, 2].map((axis) => indexOf(nodeId, axis)))
    .filter((i) => i >= 0);
  return dofs.flatMap((row) => dofs.map((col) => cellKey(row, col)));
}

function originBlockOf(element: ElementRow, from: NodeRow, to: NodeRow): number[][] {
  try {
    const k = new FrameElement2D(
      element.id,
      { id: from.id, x: from.x, z: from.z },
      { id: to.id, x: to.x, z: to.z },
      element.area,
      element.elasticity,
      element.inertia,
    ).stiffness();
    return k.slice(0, 3).map((row) => row.slice(0, 3));
  } catch {
    return [[0]];
  }
}
