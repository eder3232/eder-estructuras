"use client";

import { useState } from "react";
import { Wand2 } from "lucide-react";

import { FormulaInput } from "@/components/custom/formula-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { portalFrame, truss, type GeneratedModel, type TrussType } from "@/lib/editor/generators";

export type GeneratorKind = "portal" | "truss";

const TRUSS_NAMES: Record<TrussType, string> = { pratt: "Pratt", howe: "Howe", warren: "Warren" };

/**
 * Generar una estructura típica en un paso. **Reemplaza el modelo**: se
 * deshace con «Deshacer» como cualquier otro cambio.
 */
export function GenerateDialog({
  kinds,
  onGenerate,
}: {
  kinds: GeneratorKind[];
  onGenerate: (model: GeneratedModel) => void;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<GeneratorKind>(kinds[0]);
  const [portal, setPortal] = useState({ bays: 2, stories: 3, bayWidth: 5, storyHeight: 3, base: "fixed" as "fixed" | "pinned" });
  const [trussOptions, setTrussOptions] = useState({ type: "pratt" as TrussType, panels: 6, panelWidth: 2, height: 2 });

  const preview = kind === "portal" ? portalFrame(portal) : truss(trussOptions);

  const field = (label: string, value: number, onChange: (value: number) => void, id: string) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <FormulaInput id={id} value={value} onChange={onChange} />
    </div>
  );
  const count = (value: number) => Math.min(20, Math.max(1, Math.round(value)));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" title="Generar una estructura típica">
          <Wand2 />
          Generar…
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generar una estructura</DialogTitle>
          <DialogDescription>Reemplaza el modelo actual. Se deshace con Deshacer (Ctrl+Z).</DialogDescription>
        </DialogHeader>

        {kinds.length > 1 && (
          <ToggleGroup type="single" variant="outline" size="sm" value={kind} onValueChange={(v) => v && setKind(v as GeneratorKind)}>
            {kinds.includes("portal") && <ToggleGroupItem value="portal">Pórtico</ToggleGroupItem>}
            {kinds.includes("truss") && <ToggleGroupItem value="truss">Armadura</ToggleGroupItem>}
          </ToggleGroup>
        )}

        {kind === "portal" ? (
          <div className="grid grid-cols-2 gap-3">
            {field("Vanos", portal.bays, (v) => setPortal({ ...portal, bays: count(v) }), "gen-bays")}
            {field("Pisos", portal.stories, (v) => setPortal({ ...portal, stories: count(v) }), "gen-stories")}
            {field("Ancho de vano", portal.bayWidth, (v) => v > 0 && setPortal({ ...portal, bayWidth: v }), "gen-bay-width")}
            {field("Alto de piso", portal.storyHeight, (v) => v > 0 && setPortal({ ...portal, storyHeight: v }), "gen-story-height")}
            <div className="col-span-2 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Base</span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={portal.base}
                onValueChange={(v) => v && setPortal({ ...portal, base: v as "fixed" | "pinned" })}
              >
                <ToggleGroupItem value="fixed">Empotrada</ToggleGroupItem>
                <ToggleGroupItem value="pinned">Articulada</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Tipo</span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={trussOptions.type}
                onValueChange={(v) => v && setTrussOptions({ ...trussOptions, type: v as TrussType })}
              >
                {(Object.keys(TRUSS_NAMES) as TrussType[]).map((type) => (
                  <ToggleGroupItem key={type} value={type}>
                    {TRUSS_NAMES[type]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            {field("Paneles", trussOptions.panels, (v) => setTrussOptions({ ...trussOptions, panels: count(v) }), "gen-panels")}
            {field("Ancho de panel", trussOptions.panelWidth, (v) => v > 0 && setTrussOptions({ ...trussOptions, panelWidth: v }), "gen-panel-width")}
            {field("Altura", trussOptions.height, (v) => v > 0 && setTrussOptions({ ...trussOptions, height: v }), "gen-height")}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {preview.nodes.length} nudos y {preview.bars.length} barras
          {kind === "truss" && trussOptions.type !== "warren" && " (Pratt y Howe llevan un número par de paneles)"}.
        </p>

        <DialogFooter>
          <Button
            onClick={() => {
              onGenerate(preview);
              setOpen(false);
            }}
          >
            Generar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
