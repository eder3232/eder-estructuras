"use client";

import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useEditRow, type EditorSelection } from "./structure-editor";

/**
 * «Editar» en una fila: abre el inspector del nudo o la barra, con los campos
 * uno debajo del otro. En el celular es la forma cómoda de editar una fila de
 * 12 columnas. No se dibuja fuera de un editor.
 */
export function EditRowButton({ kind, id, name }: { kind: EditorSelection["kind"]; id: string; name: string }) {
  const edit = useEditRow();
  if (!edit) return null;
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      onClick={() => edit(kind, id)}
      title={`Editar ${name}`}
      aria-label={`Editar ${name}`}
    >
      <Pencil />
    </Button>
  );
}
