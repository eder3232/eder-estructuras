"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

import type { AssemblyResult } from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui-custom/accordion";
import { DecimalsScope, ScopeDecimalsStepper } from "./decimals-scope";
import { MatrixTable } from "./matrix-table";

type Step = AssemblyResult["steps"][number];

/**
 * Desde cuántos grados de libertad los pasos van cerrados (D14). Con 12 la
 * matriz de cada paso todavía se lee en la página (~13 columnas entran a 1400
 * px); pasado eso cada paso es un muro de números, y la torre de 10 nudos en 3D
 * tendría ~25 muros de 30×30 seguidos.
 */
export const COLLAPSE_ABOVE_DOFS = 12;

/** Las celdas que cambiaron respecto del paso anterior. */
export function diffPositions(prev: number[][] | null, curr: number[][]): [number, number][] {
  const positions: [number, number][] = [];
  curr.forEach((row, i) =>
    row.forEach((value, j) => {
      const prevValue = prev ? prev[i][j] : 0;
      if (value !== prevValue) positions.push([i, j]);
    }),
  );
  return positions;
}

/**
 * El ensamblaje paso a paso: la matriz global después de sumar cada elemento,
 * con las celdas que cambiaron resaltadas.
 *
 * Genérico desde el paso 3 de `/armaduras-3d` (2026-10-16): estaba copiado tres
 * veces, y las copias ya se habían separado — la de `/springs` y la de 3D no
 * tenían scroll propio, así que una matriz ancha **se recortaba** contra el
 * `overflow-hidden` del acordeón. Lo propio de cada sistema es solo cómo se
 * rotula un grado de libertad y cómo se cuenta un paso.
 *
 * **Pasado `COLLAPSE_ABOVE_DOFS`, los pasos van cerrados y se abren de a uno.**
 * El ensamblaje se entiende mirando *qué cambia* de un paso al siguiente, y con
 * veinte matrices grandes abiertas una debajo de la otra eso se pierde en el
 * scroll: abriendo una, se ve una.
 */
export function AssemblySteps({
  steps,
  labels,
  describe,
  diagram,
}: {
  steps: Step[];
  /** El rótulo de cada grado de libertad, en el orden de la matriz. */
  labels: string[];
  /** Qué hace el paso, después de "Paso N:" (qué elemento, qué nudos conecta). */
  describe: (step: Step) => ReactNode;
  /** El esquema con el elemento del paso señalado (los sistemas planos). */
  diagram?: (step: Step) => ReactNode;
}) {
  const [mode, setMode] = useState<"stepper" | "all">("stepper");
  return (
    <div className="flex flex-col gap-4">
      <p className="mb-0 text-sm text-muted-foreground">
        La matriz global se arma sumando la contribución de cada elemento, uno a la vez. Las celdas resaltadas son las
        que cambiaron en ese paso.
      </p>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={mode}
        onValueChange={(value) => value && setMode(value as "stepper" | "all")}
        className="self-start"
      >
        <ToggleGroupItem value="stepper">Paso a paso</ToggleGroupItem>
        <ToggleGroupItem value="all">Todos los pasos</ToggleGroupItem>
      </ToggleGroup>
      {mode === "stepper" ? (
        <AssemblyStepper steps={steps} labels={labels} describe={describe} diagram={diagram} />
      ) : (
        <AllSteps steps={steps} labels={labels} describe={describe} />
      )}
    </div>
  );
}

const PLAY_MS = 1600;

/**
 * El ensamblaje **de a un paso**, como se hace en el pizarrón: la barra del
 * paso se señala en el dibujo, se dice a qué filas y columnas van sus grados de
 * libertad, y sus números **caen** en `K` (las celdas que cambian aparecen con
 * una animación). Con «Reproducir» avanza solo.
 */
function AssemblyStepper({
  steps,
  labels,
  describe,
  diagram,
}: {
  steps: Step[];
  labels: string[];
  describe: (step: Step) => ReactNode;
  diagram?: (step: Step) => ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = steps.length - 1;
  const i = Math.min(index, last);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (i >= last) setPlaying(false);
      else setIndex(i + 1);
    }, PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing, i, last]);

  if (steps.length === 0) return null;
  const step = steps[i];
  const previous = i > 0 ? steps[i - 1].globalStiffnessAfter : null;
  const changed = diffPositions(previous, step.globalStiffnessAfter);
  const changedSet = new Set(changed.map(([r, c]) => `${r},${c}`));
  const positions = [...new Set(step.dofs)].sort((a, b) => a - b);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => {
            setPlaying(false);
            setIndex(Math.max(0, i - 1));
          }}
          disabled={i === 0}
          title="Paso anterior"
        >
          <ChevronLeft />
          <span className="sr-only">Paso anterior</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (!playing && i >= last) setIndex(0);
            setPlaying(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
          {playing ? "Pausa" : i >= last ? "Desde el principio" : "Reproducir"}
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => {
            setPlaying(false);
            setIndex(Math.min(last, i + 1));
          }}
          disabled={i >= last}
          title="Paso siguiente"
        >
          <ChevronRight />
          <span className="sr-only">Paso siguiente</span>
        </Button>
        <Slider
          className="w-40"
          min={0}
          max={Math.max(last, 1)}
          step={1}
          value={[i]}
          disabled={last === 0}
          onValueChange={([value]) => {
            setPlaying(false);
            setIndex(value);
          }}
          aria-label="Paso del ensamblaje"
        />
        <span className="text-sm tabular-nums text-muted-foreground">
          {i + 1} de {steps.length}
        </span>
      </div>

      <p className="mb-0 text-sm">
        <span className="font-medium">Paso {i + 1}:</span> {describe(step)}
      </p>
      <p className="mb-0 text-xs text-muted-foreground">
        Sus grados de libertad van a{" "}
        <span className="font-medium text-foreground">{positions.map((p) => labels[p]).join(", ")}</span>: suma su
        matriz (ya en ejes globales) en esas filas y columnas de <span className="italic">K</span>, y nada más.
      </p>

      <div className="flex flex-wrap items-start gap-4">
        {diagram && <div className="w-56 shrink-0">{diagram(step)}</div>}
        <DecimalsScope id={`stepper-${step.elementId}`}>
          <div className="flex min-w-0 max-w-full flex-col gap-2">
            <ScopeDecimalsStepper className="self-start" />
            <div className="max-w-full overflow-x-auto">
              {/* `key` por paso: las celdas que cambian se vuelven a montar y la animación se repite. */}
              <MatrixTable
                key={step.elementId}
                matrix={step.globalStiffnessAfter}
                labels={labels}
                highlight={changed}
                cellClass={(r, c) =>
                  changedSet.has(`${r},${c}`)
                    ? "animate-in fade-in-0 zoom-in-50 slide-in-from-top-2 duration-700"
                    : undefined
                }
                stickyLabels
              />
            </div>
          </div>
        </DecimalsScope>
      </div>
    </div>
  );
}

/** Todos los pasos, uno debajo del otro (o cerrados, pasados `COLLAPSE_ABOVE_DOFS`). */
function AllSteps({
  steps,
  labels,
  describe,
}: {
  steps: Step[];
  labels: string[];
  describe: (step: Step) => ReactNode;
}) {
  const collapsed = labels.length > COLLAPSE_ABOVE_DOFS;

  const matrixOf = (i: number) => {
    const step = steps[i];
    const previous = i > 0 ? steps[i - 1].globalStiffnessAfter : null;
    return (
      // La matriz global crece con la cantidad de nudos, así que necesita su
      // propio contenedor de scroll: sin él no se desborda, se **recorta**,
      // porque `AccordionContent` lleva `overflow-hidden`. Y como es de las que
      // crecen, las etiquetas van fijas: scrollear una de 30×30 sin ellas es
      // leer números sin saber de qué grado de libertad son.
      <div className="max-w-full overflow-x-auto">
        <MatrixTable
          matrix={step.globalStiffnessAfter}
          labels={labels}
          highlight={diffPositions(previous, step.globalStiffnessAfter)}
          stickyLabels
        />
      </div>
    );
  };

  const title = (step: Step, i: number) => (
    <>
      <span className="font-medium">Paso {i + 1}:</span> {describe(step)}
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      {collapsed && (
        <p className="text-sm text-muted-foreground">
          Con {labels.length} grados de libertad cada paso es una matriz de {labels.length}×{labels.length}, así que
          van cerrados: abrí el que quieras ver, y se ve de a uno.
        </p>
      )}

      {collapsed ? (
        <Accordion type="single" collapsible className="border-t">
          {steps.map((step, i) => (
            <AccordionItem key={step.elementId} value={step.elementId}>
              <AccordionTrigger className="py-2.5 text-sm font-normal">
                <span>{title(step, i)}</span>
              </AccordionTrigger>
              <AccordionContent>
                <DecimalsScope id={step.elementId}>
                  <div className="flex flex-col gap-2">
                    <ScopeDecimalsStepper className="self-start" />
                    {matrixOf(i)}
                  </div>
                </DecimalsScope>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      ) : (
        steps.map((step, i) => (
          <DecimalsScope key={step.elementId} id={step.elementId}>
            <div className="flex flex-col gap-2">
              {/* Sin `justify-between`: el stepper va pegado a su etiqueta, no
                  en el borde del bloque (el párrafo tiene ancho máximo y
                  quedaban a 500 px). `mb-0`: AccordionContent le mete `mb-4` a
                  todo `p` que no sea `:last-child`, y acá el stepper viene
                  después. */}
              <div className="flex items-start gap-3">
                <p className="mb-0 text-sm">{title(step, i)}</p>
                <ScopeDecimalsStepper className="shrink-0" />
              </div>
              {matrixOf(i)}
            </div>
          </DecimalsScope>
        ))
      )}
    </div>
  );
}
