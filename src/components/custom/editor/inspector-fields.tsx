"use client";

import { useId, type ReactNode } from "react";

import { FormulaInput } from "@/components/custom/formula-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Los campos del inspector: los de una fila de la tabla, uno debajo del otro. */
export function InspectorGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">{children}</div>;
}

export function InspectorGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-xs font-medium text-muted-foreground">{title}</legend>
      {children}
    </fieldset>
  );
}

export function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs font-normal">
        {label}
      </Label>
      <FormulaInput id={id} value={value} onChange={onChange} />
    </div>
  );
}

export function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs font-normal">
        Nombre
      </Label>
      {/* Al salir del campo, como en la tabla: un nombre a medio escribir no es un nombre. */}
      <Input id={id} key={value} defaultValue={value} onBlur={(e) => e.target.value !== value && onChange(e.target.value)} />
    </div>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
