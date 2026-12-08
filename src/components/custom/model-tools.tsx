"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, FolderOpen, Link2, Redo2, Undo2, FileJson, ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModelHistory } from "@/lib/model-history";
import { LINK_PARAM, decodeModelLink, encodeModelLink, parseModelFile, toModelFile } from "@/lib/model-file";
import { downloadUrl } from "./diagram-2d/svg-export";

interface ModelToolsProps<M> {
  /** El sistema, para el archivo y el enlace: `armaduras-2d`, `frame2d`… */
  system: string;
  model: M;
  restore: (model: M) => void;
  /** Reemplaza el modelo y devuelve el anterior (el mismo de los ejemplos). */
  replace: (model: M) => M;
  isModel: (value: unknown) => value is M;
}

/**
 * Deshacer/rehacer y el modelo fuera de la app (archivo JSON y enlace), para
 * cualquier sistema: el modelo entra y sale por props, como en
 * `model-persistence.tsx`.
 *
 * Va **una vez por página**: el historial vive acá.
 */
export function ModelTools<M>({ system, model, restore, replace, isModel }: ModelToolsProps<M>) {
  const [history] = useState(() => new ModelHistory<M>());
  const { canUndo, canRedo } = useSyncExternalStore(history.subscribe, history.getSnapshot, history.getSnapshot);
  const fileInput = useRef<HTMLInputElement>(null);

  // Cada cambio del modelo es una foto en el historial. Se observa el modelo
  // derivado (como la persistencia) y no cada acción del store: esa lista
  // alguien la olvidaría de actualizar.
  useEffect(() => {
    history.record(model);
  }, [history, model]);

  const undo = () => {
    const previous = history.undo();
    if (previous) restore(previous);
  };
  const redo = () => {
    const next = history.redo();
    if (next) restore(next);
  };

  // Ctrl+Z / Ctrl+Y (y Ctrl+Mayús+Z), salvo escribiendo en un campo: ahí el
  // navegador ya deshace el texto, y es lo que se espera.
  const keys = useRef({ undo, redo });
  useEffect(() => {
    keys.current = { undo, redo };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        keys.current.undo();
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        keys.current.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Cargar un modelo de afuera: con «Deshacer», como un ejemplo. */
  const load = (next: M, message: string) => {
    const previous = replace(next);
    toast(message, { duration: 10000, action: { label: "Deshacer", onClick: () => restore(previous) } });
  };

  // Un enlace compartido (`#modelo=…`) se carga una vez al abrir, y se saca de
  // la barra de direcciones: recargar no tiene que volver a pisar el trabajo.
  const latest = useRef({ load, system, isModel });
  useEffect(() => {
    latest.current = { load, system, isModel };
  });
  // También con la página ya abierta (pegar el enlace en la barra solo cambia el `#`).
  useEffect(() => {
    const open = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get(LINK_PARAM);
      if (!code) return;
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
      void decodeModelLink(code, latest.current.system, latest.current.isModel).then((parsed) => {
        if (parsed.ok) latest.current.load(parsed.model, "Cargaste el modelo del enlace");
        else toast.error("No se pudo abrir el enlace", { description: parsed.reason });
      });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(toModelFile(system, model), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    downloadUrl(url, `${system}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importJson = async (file: File) => {
    const parsed = parseModelFile(await file.text(), system, isModel);
    if (parsed.ok) load(parsed.model, `Cargaste «${file.name}»`);
    else toast.error("No se pudo importar", { description: parsed.reason });
  };

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = `${LINK_PARAM}=${await encodeModelLink(system, model)}`;
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success("Enlace copiado", { description: "Quien lo abra ve este mismo modelo." });
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" title="Deshacer (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
        <Undo2 />
        <span className="sr-only">Deshacer</span>
      </Button>
      <Button variant="outline" size="icon-sm" title="Rehacer (Ctrl+Y)" onClick={redo} disabled={!canRedo}>
        <Redo2 />
        <span className="sr-only">Rehacer</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" title="Guardar, abrir o compartir el modelo">
            <FileJson />
            <span className="max-sm:sr-only">Archivo</span>
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem onClick={exportJson}>
            <Download /> Guardar como archivo (.json)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => fileInput.current?.click()}>
            <FolderOpen /> Abrir un archivo…
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void copyLink()}>
            <Link2 /> Copiar enlace para compartir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void importJson(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
