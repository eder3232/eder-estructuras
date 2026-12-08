"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { toast } from "sonner";

import { StructureEditor, type EditorOps, type EditorSelection } from "@/components/custom/editor/structure-editor";
import {
  CheckField,
  InspectorGrid,
  InspectorGroup,
  NameField,
  NumberField,
} from "@/components/custom/editor/inspector-fields";
import { armadura2DEditor as editor } from "../store/editor";
import { atomElements, atomUpdateElementField } from "../store/elements";
import { atomNodes, atomToggleNodeRestrained, atomUpdateNodeField } from "../store/nodes";
import { SchemaDiagram } from "./schema-diagram";

/** El esquema de `/armaduras-2d`, editable: ver `StructureEditor`. */
export function ModelEditor() {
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
    removeNode,
    removeBar,
  };

  return (
    <StructureEditor
      nodes={nodes}
      elements={elements}
      ops={ops}
      schema={(edit) => <SchemaDiagram edit={edit} />}
      inspector={(selection) => <Inspector selection={selection} />}
      generators={["truss"]}
      onGenerate={(model) => {
        generate(model);
        toast("Generaste la armadura", { description: "Las cargas van en la tabla de nudos o en el inspector." });
      }}
    />
  );
}

function Inspector({ selection }: { selection: EditorSelection }) {
  const nodes = useAtomValue(atomNodes);
  const elements = useAtomValue(atomElements);
  const updateNode = useSetAtom(atomUpdateNodeField);
  const toggle = useSetAtom(atomToggleNodeRestrained);
  const updateElement = useSetAtom(atomUpdateElementField);

  if (selection.kind === "node") {
    const node = nodes.find((n) => n.id === selection.id);
    if (!node) return null;
    const set = (field: "x" | "z" | "forceX" | "forceZ" | "displacementX" | "displacementZ") => (value: number) =>
      updateNode({ id: node.id, field, value });
    return (
      <>
        <InspectorGrid>
          <NameField value={node.name} onChange={(value) => updateNode({ id: node.id, field: "name", value })} />
          <NumberField label="x" value={node.x} onChange={set("x")} />
          <NumberField label="z" value={node.z} onChange={set("z")} />
        </InspectorGrid>
        <InspectorGroup title="Apoyo">
          <div className="flex gap-4">
            <CheckField label="Restringido en X" checked={node.restrainedX} onChange={() => toggle({ id: node.id, axis: "x" })} />
            <CheckField label="Restringido en Z" checked={node.restrainedZ} onChange={() => toggle({ id: node.id, axis: "z" })} />
          </div>
        </InspectorGroup>
        <InspectorGroup title={node.restrainedX || node.restrainedZ ? "Fuerza (y desplazamiento impuesto en lo restringido)" : "Fuerza"}>
          <InspectorGrid>
            <NumberField label="Fuerza X" value={node.forceX} onChange={set("forceX")} />
            <NumberField label="Fuerza Z" value={node.forceZ} onChange={set("forceZ")} />
            {node.restrainedX && <NumberField label="Desplaz. X" value={node.displacementX} onChange={set("displacementX")} />}
            {node.restrainedZ && <NumberField label="Desplaz. Z" value={node.displacementZ} onChange={set("displacementZ")} />}
          </InspectorGrid>
        </InspectorGroup>
      </>
    );
  }

  const element = elements.find((e) => e.id === selection.id);
  if (!element) return null;
  const name = (id: string) => nodes.find((n) => n.id === id)?.name ?? "—";
  return (
    <InspectorGrid>
      <NameField value={element.name} onChange={(value) => updateElement({ id: element.id, field: "name", value })} />
      <NumberField label="Área" value={element.area} onChange={(value) => updateElement({ id: element.id, field: "area", value })} />
      <NumberField
        label="Módulo E"
        value={element.elasticity}
        onChange={(value) => updateElement({ id: element.id, field: "elasticity", value })}
      />
      <p className="col-span-full text-xs text-muted-foreground">
        De {name(element.fromNodeId)} a {name(element.toNodeId)}.
      </p>
    </InspectorGrid>
  );
}
