"use client";

import { useState } from "react";

import { memberAxis, memberDeflection, unitDisplacementState, type AssemblyResult } from "@/lib/engine";
import { DecimalsScope, ScopeDecimalsStepper } from "@/components/custom/decimals-scope";
import { DeformedDiagram } from "@/components/custom/diagram-2d/deformed-diagram";
import type { DiagramForce } from "@/components/custom/diagram-2d/types";
import { Math as Tex } from "@/components/custom/math";
import { MatrixTable } from "@/components/custom/matrix-table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ElementRow } from "../../store/elements";
import { dofLabels, type NodeRow } from "../../store/nodes";

const AXES = ["x", "z", "r"] as const;
const NO_FEM = { from: { axial: 0, shear: 0, moment: 0 }, to: { axial: 0, shear: 0, moment: 0 } };

/**
 * **Qué es una columna de `K`**, en un pórtico (lo que `/armaduras-2d` tenía
 * desde N5): se impone 1 en un grado de libertad —un corrimiento o **un giro**—
 * y 0 en todos los demás, y las fuerzas y momentos que hacen falta para
 * sostenerlo son esa columna.
 *
 * Las barras se dibujan curvas (Hermite, con `memberDeflection` sin carga
 * propia): un giro unitario en un nudo no corre a nadie de lugar, y con rectas
 * entre nudos no se vería nada.
 */
export function UnitDisplacement({
  elements,
  nodesById,
  assembly,
}: {
  elements: ElementRow[];
  nodesById: Map<string, NodeRow>;
  assembly: AssemblyResult;
}) {
  const nodes = [...nodesById.values()];
  const labelOf = (entry: AssemblyResult["dofOrder"][number]) =>
    `${nodesById.get(entry.nodeId)?.name ?? entry.nodeId}${dofLabels[entry.localDof]}`;

  const firstFree = assembly.dofOrder.find((e) => !e.restrained) ?? assembly.dofOrder[0];
  const [selected, setSelected] = useState(firstFree?.globalIndex ?? 0);
  if (!firstFree) return null;
  const entry = assembly.dofOrder.find((e) => e.globalIndex === selected) ?? firstFree;
  const { displacements, forces } = unitDisplacementState(assembly, entry.globalIndex);

  const diagramDisplacements = new Map<string, [number, number]>(
    nodes.map((n) => {
      const [dx, dz] = displacements.get(n.id) ?? [0, 0];
      return [n.id, [dx, dz]];
    }),
  );
  const diagramForces: DiagramForce[] = forces
    .filter((f) => Math.abs(f.value) > 1e-12)
    .map((force) => {
      const node = nodesById.get(force.nodeId)!;
      return { nodeId: force.nodeId, x: node.x, z: node.z, axis: AXES[force.localDof], value: force.value };
    });

  const elementShapes = new Map(
    elements.flatMap((element) => {
      const from = nodesById.get(element.fromNodeId);
      const to = nodesById.get(element.toNodeId);
      if (!from || !to || (from.x === to.x && from.z === to.z)) return [];
      const axis = memberAxis(from, to);
      const { cos: c, sin: s } = axis;
      const local = (d: number[]) => [c * d[0] + s * d[1], -s * d[0] + c * d[1], d[2]];
      const { points } = memberDeflection({
        axis,
        localEnds: [...local(displacements.get(from.id) ?? [0, 0, 0]), ...local(displacements.get(to.id) ?? [0, 0, 0])],
        fixedEndForces: NO_FEM,
        loads: [],
        ea: element.elasticity * element.area,
        ei: element.elasticity * element.inertia,
      });
      return [
        [
          element.id,
          points.map((p) => ({ x: from.x + c * p.x, z: from.z + s * p.x, dx: p.u * c - p.v * s, dz: p.u * s + p.v * c })),
        ] as const,
      ];
    }),
  );

  return (
    <DecimalsScope id="unit">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Imponer un desplazamiento (o giro) de 1 en:</span>
          <Select value={String(entry.globalIndex)} onValueChange={(value) => setSelected(Number(value))}>
            <SelectTrigger size="sm" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {assembly.dofOrder.map((dof) => (
                <SelectItem key={dof.globalIndex} value={String(dof.globalIndex)}>
                  {labelOf(dof)}
                  {dof.restrained ? " (apoyo)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ScopeDecimalsStepper />
        </div>

        <p className="text-sm text-muted-foreground">
          Se mueve <span className="font-medium text-foreground">solo</span> ese grado de libertad, una unidad, y se
          sostienen todos los demás en cero (también los giros). Las fuerzas y momentos que hacen falta para lograrlo{" "}
          <span className="font-medium text-foreground">son la columna {labelOf(entry)} de la matriz</span> de acá
          arriba: <Tex tex="k_{ij}" /> es la fuerza en <Tex tex="i" /> cuando <Tex tex="j" /> se desplaza una unidad.
        </p>

        <div className="flex flex-wrap items-start gap-6">
          <DeformedDiagram
            nodes={nodes}
            elements={elements}
            displacements={diagramDisplacements}
            reactions={diagramForces}
            elementForceValue={new Map()}
            elementShapes={elementShapes}
            scale={{ initial: 1, max: 4, step: 0.1 }}
            showZeroAxialLabels={false}
            legend={
              <>
                Línea punteada: la estructura sin mover. Línea sólida: con {labelOf(entry)} desplazado una unidad. Las
                flechas y los arcos son las fuerzas y momentos que hay que aplicar para sostener esa forma.
              </>
            }
          />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Columna {labelOf(entry)}</span>
            <MatrixTable
              matrix={forces.map((f) => [f.value])}
              rowLabels={assembly.dofOrder.map(labelOf)}
              colLabels={[labelOf(entry)]}
              stickyLabels
            />
          </div>
        </div>
      </div>
    </DecimalsScope>
  );
}
