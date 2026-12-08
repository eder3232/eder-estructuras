"use client";

import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";

import { FrameElement2D, TrussElement2D } from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { DecimalsScope, ScopeDecimalsStepper } from "./decimals-scope";
import { MatrixTable } from "./matrix-table";

interface ExplorerElement {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
  area: number;
  elasticity: number;
  /** Solo los pórticos. */
  inertia?: number;
}

const DEG = Math.PI / 180;
const fmt = (v: number) => (Math.abs(v) < 5e-13 ? "0" : v.toFixed(4));

/**
 * **Qué hace T**, girando la barra: la misma barra (mismo largo, misma sección)
 * a cualquier ángulo θ, con sus ejes locales dibujados, y cómo cambian `T` y la
 * matriz en ejes globales. La matriz local no cambia: es la misma barra. Todo
 * lo que depende de la inclinación está en `T`.
 *
 * Usa los mismos elementos del motor (`TrussElement2D`, `FrameElement2D`) con
 * la barra puesta a ese ángulo: los números son los que ensamblaría.
 */
export function TransformationExplorer({
  kind,
  elements,
  nodesById,
}: {
  kind: "truss" | "frame";
  elements: readonly ExplorerElement[];
  nodesById: ReadonlyMap<string, { x: number; z: number; name: string }>;
}) {
  const valid = elements.filter((e) => {
    const a = nodesById.get(e.fromNodeId);
    const b = nodesById.get(e.toNodeId);
    return a && b && (a.x !== b.x || a.z !== b.z) && e.area > 0 && e.elasticity > 0 && (kind === "truss" || (e.inertia ?? 0) > 0);
  });
  const [chosenId, setChosenId] = useState<string | null>(null);
  const element = valid.find((e) => e.id === chosenId) ?? valid[0];
  const [theta, setTheta] = useState<number | null>(null);
  if (!element) return null;

  const a = nodesById.get(element.fromNodeId)!;
  const b = nodesById.get(element.toNodeId)!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const realTheta = Math.round(((Math.atan2(b.z - a.z, b.x - a.x) / DEG + 360) % 360) * 10) / 10;
  const angle = theta ?? realTheta;
  const from = { id: "i", x: 0, z: 0 };
  const to = { id: "j", x: length * Math.cos(angle * DEG), z: length * Math.sin(angle * DEG) };

  const axes = kind === "truss" ? ["x", "z"] : ["x", "z", "θ"];
  const globalLabels = [a.name, b.name].flatMap((n) => axes.map((axis) => `${n}${axis}`));
  let transform: number[][];
  let local: number[][];
  let global: number[][];
  let transformLabels: { rows: string[]; cols: string[] };
  let formula: string;
  if (kind === "truss") {
    const breakdown = new TrussElement2D(element.id, from, to, element.area, element.elasticity).breakdown();
    transform = breakdown.transform;
    local = breakdown.localStiffness;
    global = breakdown.globalStiffness;
    transformLabels = { rows: globalLabels, cols: [`${a.name}x′`, `${b.name}x′`] };
    formula = "K = T · k · Tᵀ";
  } else {
    const frame = new FrameElement2D(element.id, from, to, element.area, element.elasticity, element.inertia!);
    transform = frame.transform();
    local = frame.localStiffness();
    global = frame.stiffness();
    const localAxes = ["x′", "y′", "θ"];
    transformLabels = {
      rows: [a.name, b.name].flatMap((n) => localAxes.map((axis) => `${n}${axis}`)),
      cols: globalLabels,
    };
    formula = "K = Tᵀ · k · T";
  }

  return (
    <DecimalsScope id="transformation-explorer">
      <div className="flex flex-col gap-3 rounded-md border border-dashed p-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold">Girá la barra: qué hace T</h3>
          <p className="mb-0 text-xs text-muted-foreground">
            La misma barra a otro ángulo. <span className="italic">k</span> (ejes locales) no cambia: es la misma barra.
            Lo que cambia con la inclinación está todo en <span className="italic">T</span>, y con ella la matriz en
            ejes globales ({formula}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {valid.length > 1 &&
            valid.slice(0, 30).map((e) => (
              <Button
                key={e.id}
                size="sm"
                variant={e.id === element.id ? "default" : "outline"}
                className="h-7 px-2"
                onClick={() => {
                  setChosenId(e.id);
                  setTheta(null);
                }}
                aria-pressed={e.id === element.id}
              >
                {e.name}
              </Button>
            ))}
        </div>

        <div className="flex flex-wrap items-start gap-4">
          <BarSketch angle={angle} fromName={a.name} toName={b.name} />
          <div className="flex min-w-56 flex-1 flex-col gap-2">
            <Label className="text-sm font-normal">
              θ = <span className="font-semibold tabular-nums">{angle.toFixed(1)}°</span>
              {theta !== null && theta !== realTheta && (
                <span className="text-muted-foreground"> (la real es {realTheta}°)</span>
              )}
            </Label>
            <Slider
              min={0}
              max={360}
              step={0.5}
              value={[angle]}
              onValueChange={([value]) => setTheta(value)}
              aria-label="Ángulo de la barra"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">
                cos θ = {fmt(Math.cos(angle * DEG))} · sin θ = {fmt(Math.sin(angle * DEG))} · L = {fmt(length)}
              </span>
              {[0, 30, 45, 90].map((preset) => (
                <Button key={preset} size="sm" variant="ghost" className="h-6 px-1.5" onClick={() => setTheta(preset)}>
                  {preset}°
                </Button>
              ))}
              {theta !== null && (
                <Button size="sm" variant="ghost" className="h-6 px-1.5" onClick={() => setTheta(null)}>
                  <RotateCcw /> la real
                </Button>
              )}
            </div>
            <ScopeDecimalsStepper className="self-start" />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <figure className="flex min-w-0 max-w-full flex-col gap-1">
            <figcaption className="text-xs text-muted-foreground">T</figcaption>
            <div className="max-w-full overflow-x-auto">
              <MatrixTable matrix={transform} rowLabels={transformLabels.rows} colLabels={transformLabels.cols} />
            </div>
          </figure>
          <figure className="flex min-w-0 max-w-full flex-col gap-1">
            <figcaption className="text-xs text-muted-foreground">k (no depende de θ)</figcaption>
            <div className="max-w-full overflow-x-auto">
              <MatrixTable matrix={local} />
            </div>
          </figure>
          <figure className="flex min-w-0 max-w-full flex-col gap-1">
            <figcaption className="text-xs text-muted-foreground">K de la barra, en ejes globales</figcaption>
            <div className="max-w-full overflow-x-auto">
              <MatrixTable matrix={global} labels={globalLabels} />
            </div>
          </figure>
        </div>
      </div>
    </DecimalsScope>
  );
}

/** La barra al ángulo θ, con los ejes globales (gris) y los locales x′, y′ (violeta), como en las matrices locales. */
function BarSketch({ angle, fromName, toName }: { angle: number; fromName: string; toName: string }) {
  const arrow = `explorer-arrow-${useId().replace(/:/g, "")}`;
  const c = Math.cos(angle * DEG);
  const s = Math.sin(angle * DEG);
  // En el SVG la z va hacia abajo: se invierte.
  const end = { x: 40 * c, y: -40 * s };
  const axis = (dx: number, dy: number, text: string, className: string) => (
    <g className={className}>
      <line x1={0} y1={0} x2={dx} y2={dy} strokeWidth={1.5} markerEnd={`url(#${arrow})`} stroke="currentColor" />
      <text x={dx * 1.18} y={dy * 1.18 + 3} fontSize={8} textAnchor="middle" fill="currentColor">
        {text}
      </text>
    </g>
  );
  const arcEnd = { x: 16 * c, y: -16 * s };
  const largeArc = angle > 180 ? 1 : 0;
  return (
    <svg viewBox="-60 -60 120 120" className="size-40 shrink-0 rounded-md border bg-muted/20" role="img" aria-label={`Barra a ${angle.toFixed(1)} grados`}>
      <defs>
        <marker id={arrow} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
      </defs>
      {axis(50, 0, "x", "text-muted-foreground")}
      {axis(0, -50, "z", "text-muted-foreground")}
      {angle > 0.5 && angle < 359.5 && (
        <path d={`M 16 0 A 16 16 0 ${largeArc} 0 ${arcEnd.x} ${arcEnd.y}`} fill="none" className="stroke-amber-500" strokeWidth={1} />
      )}
      <line x1={0} y1={0} x2={end.x} y2={end.y} className="stroke-foreground" strokeWidth={3} strokeLinecap="round" />
      <circle cx={0} cy={0} r={2.5} className="fill-primary" />
      <circle cx={end.x} cy={end.y} r={2.5} className="fill-primary" />
      <text x={-4} y={10} fontSize={7} textAnchor="end" className="fill-foreground">
        {fromName}
      </text>
      <text x={end.x + 4 * c} y={end.y - 4 * s + 8} fontSize={7} className="fill-foreground">
        {toName}
      </text>
      <g transform={`translate(${end.x / 2} ${end.y / 2})`}>
        {axis(22 * c, -22 * s, "x′", "text-violet-500")}
        {axis(-22 * s, -22 * c, "y′", "text-violet-500")}
      </g>
    </svg>
  );
}
