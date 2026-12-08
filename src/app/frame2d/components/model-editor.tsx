"use client";

import type { ReactNode } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import type { SchemaEdit } from "@/components/custom/diagram-2d/schema-diagram";
import { StructureEditor, type EditorOps, type EditorSelection } from "@/components/custom/editor/structure-editor";
import {
  CheckField,
  InspectorGrid,
  InspectorGroup,
  NameField,
  NumberField,
} from "@/components/custom/editor/inspector-fields";
import { Button } from "@/components/ui/button";
import type { GeneratedModel } from "@/lib/editor/generators";
import { frame2DEditor as editor } from "../store/editor";
import { atomElements, atomUpdateElementField } from "../store/elements";
import { atomAddLoad, atomLoads } from "../store/loads";
import { atomNodes, atomToggleNodeRestrained, atomUpdateNodeField, type NodeNumericField } from "../store/nodes";
import { SchemaDiagram } from "./schema-diagram";

interface ModelEditorProps {
  /**
   * `false` en el sismo: ahí las cargas son de cada caso y tienen sus tablas.
   * Con `true`, el inspector de un nudo lleva sus fuerzas y el de una barra
   * deja agregarle una carga.
   */
  withLoads?: boolean;
  /** El esquema a dibujar (el sismo pone el suyo, con el selector de caso). */
  schema?: (edit: SchemaEdit) => ReactNode;
  /** Lo que además cuelga de un nudo borrado (las cargas por caso del sismo). */
  onNodeRemoved?: (id: string) => void;
  onGenerated?: () => void;
}

/** El esquema de `/frame2d` (y del sismo), editable: ver `StructureEditor`. */
export function ModelEditor({ withLoads = true, schema, onNodeRemoved, onGenerated }: ModelEditorProps) {
  const nodes = useAtomValue(atomNodes);
  const elements = useAtomValue(atomElements);
  const addNode = useSetAtom(editor.atomAddNodeAt);
  const addBar = useSetAtom(editor.atomAddBarBetween);
  const moveNode = useSetAtom(editor.atomMoveNode);
  const removeNode = useSetAtom(editor.atomRemoveNodeWithBars);
  const removeBar = useSetAtom(editor.atomRemoveBar);
  const generate = useSetAtom(editor.atomApplyGenerated);

  const ops: EditorOps = {
    addNode,
    addBar: (from, to) => addBar({ from, to }),
    moveNode: (id, at) => moveNode({ id, at }),
    removeNode: (id) => {
      removeNode(id);
      onNodeRemoved?.(id);
    },
    removeBar,
  };

  return (
    <StructureEditor
      nodes={nodes}
      elements={elements}
      ops={ops}
      schema={schema ?? ((edit) => <SchemaDiagram edit={edit} />)}
      inspector={(selection) => <Inspector selection={selection} withLoads={withLoads} />}
      generators={["portal", "truss"]}
      onGenerate={(model: GeneratedModel) => {
        generate(model);
        onGenerated?.();
        toast("Generaste la estructura", {
          description: withLoads ? "Las cargas van en sus tablas o en el inspector." : "Las cargas van en sus tablas.",
        });
      }}
    />
  );
}

function Inspector({ selection, withLoads }: { selection: EditorSelection; withLoads: boolean }) {
  const nodes = useAtomValue(atomNodes);
  const elements = useAtomValue(atomElements);
  const loads = useAtomValue(atomLoads);
  const updateNode = useSetAtom(atomUpdateNodeField);
  const toggle = useSetAtom(atomToggleNodeRestrained);
  const updateElement = useSetAtom(atomUpdateElementField);
  const addLoad = useSetAtom(atomAddLoad);

  if (selection.kind === "node") {
    const node = nodes.find((n) => n.id === selection.id);
    if (!node) return null;
    const set = (field: NodeNumericField) => (value: number) => updateNode({ id: node.id, field, value });
    return (
      <>
        <InspectorGrid>
          <NameField value={node.name} onChange={(value) => updateNode({ id: node.id, field: "name", value })} />
          <NumberField label="x" value={node.x} onChange={set("x")} />
          <NumberField label="z" value={node.z} onChange={set("z")} />
        </InspectorGrid>
        <InspectorGroup title="Apoyo">
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <CheckField label="X" checked={node.restrainedX} onChange={() => toggle({ id: node.id, axis: "x" })} />
            <CheckField label="Z" checked={node.restrainedZ} onChange={() => toggle({ id: node.id, axis: "z" })} />
            <CheckField label="Giro" checked={node.restrainedR} onChange={() => toggle({ id: node.id, axis: "r" })} />
          </div>
        </InspectorGroup>
        {withLoads && (
          <InspectorGroup title="Cargas en el nudo">
            <InspectorGrid>
              <NumberField label="Fuerza X" value={node.forceX} onChange={set("forceX")} />
              <NumberField label="Fuerza Z" value={node.forceZ} onChange={set("forceZ")} />
              <NumberField label="Momento" value={node.momentR} onChange={set("momentR")} />
            </InspectorGrid>
          </InspectorGroup>
        )}
      </>
    );
  }

  const element = elements.find((e) => e.id === selection.id);
  if (!element) return null;
  const name = (id: string) => nodes.find((n) => n.id === id)?.name ?? "—";
  const own = loads.filter((load) => load.elementId === element.id).length;
  const set = (field: "area" | "inertia" | "elasticity") => (value: number) =>
    updateElement({ id: element.id, field, value });
  return (
    <>
      <InspectorGrid>
        <NameField value={element.name} onChange={(value) => updateElement({ id: element.id, field: "name", value })} />
        <NumberField label="Área" value={element.area} onChange={set("area")} />
        <NumberField label="Inercia" value={element.inertia} onChange={set("inertia")} />
        <NumberField label="Módulo E" value={element.elasticity} onChange={set("elasticity")} />
      </InspectorGrid>
      <p className="text-xs text-muted-foreground">
        De {name(element.fromNodeId)} a {name(element.toNodeId)}.{" "}
        {own === 0 ? "Sin cargas." : `${own} ${own === 1 ? "carga" : "cargas"} en «Cargas en barras».`}
      </p>
      {withLoads && (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              addLoad({ elementId: element.id });
              toast("Se agregó una carga a la barra", { description: "Completala en la tabla «Cargas en barras»." });
            }}
          >
            <Plus />
            Agregar una carga
          </Button>
        </div>
      )}
    </>
  );
}
