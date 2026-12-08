import { createEditorAtoms } from "@/lib/editor/editor-atoms";
import { atomAddElement, atomElementsBase } from "./elements";
import { atomLoadsBase } from "./loads";
import { atomAddNode, atomNodesBase } from "./nodes";

/**
 * El editor gráfico de `/frame2d` (y del sismo, que usa estos mismos átomos en
 * su propio store): ver `createEditorAtoms`.
 */
export const frame2DEditor = createEditorAtoms({
  nodesBase: atomNodesBase,
  elementsBase: atomElementsBase,
  addNode: atomAddNode,
  addElement: atomAddElement,
  support: (support) => ({
    restrainedX: support === "fixed" || support === "pinned",
    restrainedZ: support !== "free",
    restrainedR: support === "fixed",
  }),
  section: (like) => ({ area: like.area, elasticity: like.elasticity, inertia: like.inertia }),
  // Una carga en una barra que ya no existe es un error, no un dato: se va con la barra.
  onElementsRemoved: (get, set, ids) => {
    set(atomLoadsBase, (loads) => loads.filter((load) => !ids.includes(load.elementId)));
  },
});
