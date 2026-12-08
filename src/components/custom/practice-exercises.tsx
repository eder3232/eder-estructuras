"use client";

import { useState, type ReactNode } from "react";
import { Dices } from "lucide-react";

import {
  FrameElement2D,
  TrussElement2D,
  cellContributions,
  type AssemblyResult,
  type DofOrderEntry,
  type SolveResult,
} from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Alternative } from "@/lib/practice/diagnose";
import { newSeed, randomBar } from "@/lib/practice/random";
import { ValuesQuiz } from "./matrix-quiz";

const n = (v: number) => (Math.abs(v) < 1e-12 ? "0" : String(Number(v.toPrecision(6))));
const Done = ({ show }: { show: boolean }) =>
  show ? <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">✓ Ya lo resolviste.</span> : null;

// ── La matriz de una barra de armadura en ejes globales ──

/**
 * Pista y errores típicos de una celda de la matriz global de una barra de
 * armadura: `±EA/L` por `c²`, `s²` o `c·s`, positivo en los bloques de un mismo
 * nudo y negativo en los cruces.
 */
export function trussCellHelp(eaOverL: number, c: number, s: number) {
  const factor = (i: number, j: number) => {
    const [a, b] = [i % 2, j % 2];
    return a === 0 && b === 0 ? { tex: "c²", value: c * c } : a === 1 && b === 1 ? { tex: "s²", value: s * s } : { tex: "c·s", value: c * s };
  };
  const sign = (i: number, j: number) => ((i < 2) === (j < 2) ? 1 : -1);
  return {
    hint: (i: number, j: number): ReactNode => {
      const f = factor(i, j);
      return (
        <>
          <span className="font-mono">
            {sign(i, j) > 0 ? "+" : "−"}EA/L · {f.tex}
          </span>{" "}
          ({sign(i, j) > 0 ? "un bloque de un mismo nudo: positivo" : "un cruce entre los dos nudos: negativo"}), con EA/L ={" "}
          {n(eaOverL)}, c = {n(c)} y s = {n(s)}.
        </>
      );
    },
    alternatives: (i: number, j: number): Alternative[] => {
      const swapped = factor(i, j).tex === "c²" ? s * s : factor(i, j).tex === "s²" ? c * c : null;
      return [
        { value: sign(i, j) * eaOverL, reason: "Es EA/L sin transformar: falta multiplicarlo por c², s² o c·s." },
        { value: eaOverL * factor(i, j).value, reason: "El número está bien pero el signo no: en un cruce entre los dos nudos va negativo." },
        ...(swapped === null
          ? []
          : [{ value: sign(i, j) * eaOverL * swapped, reason: "Tiene c y s cambiados: c = Δx/L y s = Δz/L." }]),
      ];
    },
  };
}

// ── El bloque del nudo de origen de una barra de pórtico ──

const FRAME_FORMULAS = [
  ["EA/L·c² + 12EI/L³·s²", "(EA/L − 12EI/L³)·c·s", "−6EI/L²·s"],
  ["(EA/L − 12EI/L³)·c·s", "EA/L·s² + 12EI/L³·c²", "6EI/L²·c"],
  ["−6EI/L²·s", "6EI/L²·c", "4EI/L"],
];

/** Pista y errores típicos del bloque 3×3 del nudo de origen de una barra de pórtico. */
export function frameBlockHelp(length: number, ea: number, ei: number, c: number, s: number) {
  const a = ea / length;
  const b = (12 * ei) / length ** 3;
  const d = (6 * ei) / length ** 2;
  const local = [
    [a, 0, 0],
    [0, b, d],
    [0, d, (4 * ei) / length],
  ];
  const axialOnly = [
    [a * c * c, a * c * s, 0],
    [a * c * s, a * s * s, 0],
    [0, 0, 0],
  ];
  return {
    hint: (i: number, j: number): ReactNode => (
      <>
        <span className="font-mono">{FRAME_FORMULAS[i][j]}</span>, con EA/L = {n(a)}, 12EI/L³ = {n(b)}, 6EI/L² = {n(d)},
        4EI/L = {n((4 * ei) / length)}, c = {n(c)} y s = {n(s)}.
      </>
    ),
    alternatives: (i: number, j: number): Alternative[] => [
      { value: local[i][j], reason: "Es el término de k en ejes locales, sin transformar: falta pasarlo por T." },
      { value: axialOnly[i][j], reason: "Tiene solo la parte axial: falta el término de flexión (12EI/L³)." },
    ],
  };
}

// ── Numerar los grados de libertad ──

/**
 * «¿En qué posición de `K` va cada grado de libertad?»: la numeración, que es
 * lo primero que se hace en el pizarrón y donde un error lo corre todo.
 */
export function DofNumberingExercise({
  dofOrder,
  nodes,
  axes,
  restrainedFirst,
  onSolved,
  solved,
}: {
  dofOrder: readonly DofOrderEntry[];
  /** En el orden de la tabla. */
  nodes: readonly { id: string; name: string }[];
  axes: readonly string[];
  restrainedFirst: boolean;
  onSolved: () => void;
  solved: boolean;
}) {
  const position = new Map(dofOrder.map((e) => [`${e.nodeId}:${e.localDof}`, e]));
  const listed = nodes.filter((node) => axes.some((_, axis) => position.has(`${node.id}:${axis}`)));
  const expected = listed.map((node) => axes.map((_, axis) => position.get(`${node.id}:${axis}`)?.globalIndex ?? 0));
  return (
    <div className="flex flex-col gap-2">
      <ValuesQuiz
        rowLabels={listed.map((node) => node.name)}
        colLabels={[...axes]}
        expected={expected}
        title="Numerá los grados de libertad"
        instruction={
          <>
            escribí en qué posición de la matriz global (desde 0, como en la tabla «Posición») va cada grado de
            libertad,{" "}
            {restrainedFirst ? "con los restringidos arriba (está encendido)." : "en el orden de la tabla de nudos."}
          </>
        }
        hint={(i, j) => {
          const entry = position.get(`${listed[i].id}:${j}`);
          return entry?.restrained
            ? restrainedFirst
              ? "es un grado de libertad restringido: va en el primer grupo, antes que todos los libres, en el orden de la tabla."
              : "es restringido, pero sin «restringidos arriba» va donde le toca por el orden de la tabla."
            : restrainedFirst
              ? "es libre: va después de todos los restringidos, en el orden de la tabla."
              : "va en el orden de la tabla: nudo por nudo, y en cada nudo sus ejes en orden.";
        }}
        alternatives={(i, j) => [
          { value: expected[i][j] + 1, reason: "Contaste desde 1: acá las posiciones arrancan en 0, como en la tabla." },
          ...(restrainedFirst
            ? [
                {
                  value: i * axes.length + j,
                  reason: "Esa es la numeración en el orden de la tabla: con «restringidos arriba» primero van todos los restringidos.",
                },
              ]
            : []),
        ]}
        onSolved={onSolved}
      />
      <Done show={solved} />
    </div>
  );
}

// ── Sumar una celda de K ──

/**
 * El ensamblaje en una celda: **cuánto vale `K[i][j]`** sumando lo que le
 * aporta cada barra. Se eligen celdas con al menos dos aportes, que es donde
 * está el ejercicio.
 */
export function AssemblyCellExercise({
  assembly,
  labelOf,
  elements,
  onSolved,
  isSolved,
}: {
  assembly: AssemblyResult;
  labelOf: (entry: DofOrderEntry) => string;
  elements: readonly { id: string; name: string; fromNodeId: string; toNodeId: string }[];
  onSolved: (key: string) => void;
  isSolved: (key: string) => boolean;
}) {
  const { dofOrder, steps, globalStiffness } = assembly;
  const nodeIds = elements.map((e) => ({ id: e.id, nodeIds: [e.fromNodeId, e.toNodeId] }));
  const candidates: { row: number; col: number }[] = [];
  dofOrder.forEach((_, row) =>
    dofOrder.forEach((__, col) => {
      if (col < row) return;
      const parts = cellContributions(steps, nodeIds, dofOrder, row, col).filter((c) => Math.abs(c.value) > 1e-9);
      if (parts.length >= 2) candidates.push({ row, col });
    }),
  );
  const [index, setIndex] = useState(0);
  if (candidates.length === 0) {
    return <p className="text-sm text-muted-foreground">En este modelo ninguna celda junta el aporte de dos barras.</p>;
  }
  const { row, col } = candidates[index % candidates.length];
  const parts = cellContributions(steps, nodeIds, dofOrder, row, col).filter((c) => Math.abs(c.value) > 1e-9);
  const name = (id: string) => elements.find((e) => e.id === id)?.name ?? id;
  const label = `${labelOf(dofOrder[row])} · ${labelOf(dofOrder[col])}`;
  const key = `${labelOf(dofOrder[row])}-${labelOf(dofOrder[col])}`;
  const total = globalStiffness[row][col];

  return (
    <div className="flex flex-col gap-2">
      <ValuesQuiz
        key={key}
        rowLabels={[`K[${label}]`]}
        colLabels={["valor"]}
        expected={[[total]]}
        title={`Sumá la celda ${label} de K`}
        instruction="¿cuánto vale, ya ensamblada? Cada barra que toca los dos nudos le suma lo de su matriz en esa posición."
        hint={() => (
          <>
            le aportan {parts.map((p) => name(p.elementId)).join(" y ")}: buscá esa celda en la matriz global de cada
            una (sección 1) y sumalas.
          </>
        )}
        alternatives={() =>
          parts.flatMap((part) => [
            {
              value: part.value,
              reason: `Es solo lo que aporta ${name(part.elementId)}: falta sumar lo de ${parts
                .filter((p) => p !== part)
                .map((p) => name(p.elementId))
                .join(" y ")}.`,
            },
            ...(parts.length > 2
              ? [{ value: total - part.value, reason: `Falta el aporte de ${name(part.elementId)}.` }]
              : []),
          ])
        }
        onSolved={() => onSolved(key)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" onClick={() => setIndex(index + 1)}>
          Otra celda
        </Button>
        <span className="text-xs text-muted-foreground">
          {candidates.length} celdas de este modelo juntan dos aportes o más.
        </span>
        <Done show={isSolved(key)} />
      </div>
    </div>
  );
}

// ── Los desplazamientos libres ──

/** La solución: los desplazamientos de los grados de libertad libres, `Uf`. */
export function SolutionExercise({
  assembly,
  solved,
  labelOf,
  onSolved,
  isSolved,
}: {
  assembly: AssemblyResult;
  solved: SolveResult;
  labelOf: (entry: DofOrderEntry) => string;
  onSolved: () => void;
  isSolved: boolean;
}) {
  const free = assembly.dofOrder.filter((e) => !e.restrained);
  if (free.length === 0) return <p className="text-sm text-muted-foreground">No hay grados de libertad libres.</p>;
  return (
    <div className="flex flex-col gap-2">
      <ValuesQuiz
        rowLabels={free.map(labelOf)}
        colLabels={["Uf"]}
        expected={free.map((e) => [solved.displacements.get(e.nodeId)?.[e.localDof] ?? 0])}
        title="Los desplazamientos libres"
        instruction="resolvé el sistema de los grados de libertad libres (la sección 3 tiene Kff, Ff y Kfr) y escribí Uf."
        hint={() => (
          <>
            <span className="font-mono">Uf = Kff⁻¹ · (Ff − Kfr · Ur)</span>. Con apoyos fijos <span className="font-mono">Ur = 0</span>{" "}
            y queda <span className="font-mono">Kff · Uf = Ff</span>; si hay cargas en las barras, a{" "}
            <span className="font-mono">Ff</span> se le resta el FEM.
          </>
        )}
        onSolved={onSolved}
      />
      <Done show={isSolved} />
    </div>
  );
}

// ── Una barra al azar ──

/**
 * Un ejercicio que no depende del modelo cargado: una barra con números de
 * pizarrón, generada con una **semilla** (el mismo número, la misma barra).
 */
export function RandomBarExercise({
  kind,
  onSolved,
  isSolved,
}: {
  kind: "truss" | "frame";
  onSolved: (key: string) => void;
  isSolved: (key: string) => boolean;
}) {
  const [seed, setSeed] = useState(() => newSeed());
  const [draft, setDraft] = useState(String(seed));
  const bar = randomBar(seed);
  const from = { id: "i", ...bar.from };
  const to = { id: "j", ...bar.to };
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const c = (to.x - from.x) / length;
  const s = (to.z - from.z) / length;
  const key = String(seed);

  const data = (
    <p className="mb-0 text-sm">
      Barra de <span className="font-mono">i ({bar.from.x}, {bar.from.z})</span> a{" "}
      <span className="font-mono">j ({bar.to.x}, {bar.to.z})</span>, con A = {n(bar.area)}, E = {n(bar.elasticity)}
      {kind === "frame" && <> e I = {n(bar.inertia)}</>}.
    </p>
  );

  const quiz =
    kind === "truss"
      ? (() => {
          const k = new TrussElement2D("e", from, to, bar.area, bar.elasticity).stiffness();
          const help = trussCellHelp((bar.area * bar.elasticity) / length, c, s);
          const labels = ["ix", "iz", "jx", "jz"];
          return (
            <ValuesQuiz
              key={key}
              rowLabels={labels}
              colLabels={labels}
              expected={k}
              title="Su matriz en ejes globales"
              hint={help.hint}
              alternatives={help.alternatives}
              onSolved={() => onSolved(key)}
            />
          );
        })()
      : (() => {
          const k = new FrameElement2D("e", from, to, bar.area, bar.elasticity, bar.inertia).stiffness();
          const help = frameBlockHelp(length, bar.area * bar.elasticity, bar.elasticity * bar.inertia, c, s);
          const labels = ["ix", "iz", "iθ"];
          return (
            <ValuesQuiz
              key={key}
              rowLabels={labels}
              colLabels={labels}
              expected={k.slice(0, 3).map((row) => row.slice(0, 3))}
              title="El bloque del nudo i en ejes globales"
              instruction={
                <>
                  completá el bloque 3×3 del nudo i (Tᵀ·k·T). Podés escribir la cuenta (
                  <code className="text-xs">4*2e7*0.0002/5</code>) en vez del resultado.
                </>
              }
              hint={help.hint}
              alternatives={help.alternatives}
              onSolved={() => onSolved(key)}
            />
          );
        })();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Ejercicio n.º</span>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const value = Number.parseInt(draft, 10);
            if (Number.isFinite(value) && value > 0) setSeed(value);
            else setDraft(String(seed));
          }}
          inputMode="numeric"
          className="h-8 w-24"
          aria-label="Número de ejercicio"
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const next = newSeed();
            setSeed(next);
            setDraft(String(next));
          }}
        >
          <Dices />
          Otro
        </Button>
        <span className="text-xs text-muted-foreground">El mismo número da siempre la misma barra: se puede dictar.</span>
      </div>
      {data}
      {quiz}
      <Done show={isSolved(key)} />
    </div>
  );
}
