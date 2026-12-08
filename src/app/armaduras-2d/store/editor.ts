import { createEditorAtoms } from "@/lib/editor/editor-atoms";
import { atomAddElement, atomElementsBase } from "./elements";
import { atomAddNode, atomNodesBase } from "./nodes";

/** El editor gráfico de `/armaduras-2d`: ver `createEditorAtoms`. */
export const armadura2DEditor = createEditorAtoms({
  nodesBase: atomNodesBase,
  elementsBase: atomElementsBase,
  addNode: atomAddNode,
  addElement: atomAddElement,
  // Una armadura no tiene giro: empotrado y articulado son lo mismo.
  support: (support) => ({
    restrainedX: support === "fixed" || support === "pinned",
    restrainedZ: support !== "free",
  }),
  section: (like) => ({ area: like.area, elasticity: like.elasticity }),
});
