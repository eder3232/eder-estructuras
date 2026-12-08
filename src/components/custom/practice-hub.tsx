"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { forgetProgress, markSolved, solvedExercises, subscribeProgress } from "@/lib/practice/progress";
import { DecimalsScope } from "./decimals-scope";

const EMPTY: ReadonlySet<string> = new Set();

/** Lo resuelto en un sistema, guardado en el navegador: un registro, no un puntaje. */
export function usePracticeProgress(system: string) {
  const solved = useSyncExternalStore(
    subscribeProgress,
    () => solvedExercises(system),
    () => EMPTY,
  );
  return { solved, solve: (id: string) => markSolved(system, id) };
}

export interface PracticeExercise {
  /** El tipo de ejercicio; lo resuelto se guarda como `${id}:${lo que sea}`. */
  id: string;
  label: string;
  render: (solve: (key: string) => void, isSolved: (key: string) => boolean) => ReactNode;
}

/**
 * El modo práctica de un sistema: los tipos de ejercicio, uno a la vez, y lo
 * que ya se resolvió (con una ✓, sin puntos ni rachas).
 */
export function PracticeHub({ system, exercises }: { system: string; exercises: PracticeExercise[] }) {
  const [enabled, setEnabled] = useState(false);
  const [current, setCurrent] = useState(exercises[0]?.id);
  const { solved, solve } = usePracticeProgress(system);
  const exercise = exercises.find((e) => e.id === current) ?? exercises[0];
  const solvedOfKind = (id: string) => [...solved].some((key) => key.startsWith(`${id}:`));

  return (
    <DecimalsScope id="practice">
      <div className="flex flex-col gap-4 rounded-md border border-dashed p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Switch id={`practice-${system}`} checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor={`practice-${system}`} className="font-medium">
            Modo práctica
          </Label>
          <span className="text-sm text-muted-foreground">Resolvelo vos y comparalo con lo que calcula la app.</span>
        </div>

        {enabled && exercise && (
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={exercise.id}
              onValueChange={(value) => value && setCurrent(value)}
              className="flex-wrap justify-start"
            >
              {exercises.map((e) => (
                <ToggleGroupItem key={e.id} value={e.id} className="gap-1">
                  {solvedOfKind(e.id) && <Check className="text-emerald-600 dark:text-emerald-400" />}
                  {e.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            {exercise.render(
              (key) => solve(`${exercise.id}:${key}`),
              (key) => solved.has(`${exercise.id}:${key}`),
            )}

            {solved.size > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>
                  Lo que ya resolviste queda marcado con ✓ (se guarda en este navegador): {solved.size}{" "}
                  {solved.size === 1 ? "ejercicio" : "ejercicios"} en este sistema.
                </span>
                <Button size="sm" variant="ghost" className="h-6 px-1.5 text-xs" onClick={() => forgetProgress(system)}>
                  Borrar el registro
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </DecimalsScope>
  );
}
