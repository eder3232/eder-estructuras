import { atom, type Getter, type PrimitiveAtom, type Setter, type WritableAtom } from "jotai";

import type { GeneratedModel, Support } from "./generators";
import { canAddBar, moveNode, removeNode, type EditableBar, type EditableNode } from "./model-edit";

/**
 * Las acciones del editor gráfico sobre el store de un sistema.
 *
 * Las filas nuevas las crean **las mismas acciones de los botones «+»** de las
 * tablas (con sus valores por defecto: un nudo libre, la sección heredada), y
 * después se les pone la posición o los extremos. Así un nudo dibujado y uno
 * agregado desde la tabla son exactamente iguales.
 */
export function createEditorAtoms<N extends EditableNode, E extends EditableBar>(config: {
  nodesBase: PrimitiveAtom<N[]>;
  elementsBase: PrimitiveAtom<E[]>;
  addNode: WritableAtom<null, [afterId?: string], void>;
  addElement: WritableAtom<null, [afterId?: string], void>;
  /** Los campos de apoyo de cada tipo de apoyo de los generadores. */
  support: (support: Support) => Partial<N>;
  /** La sección que se conserva al generar (la de la última barra que había). */
  section: (like: E) => Partial<E>;
  /** Lo que cuelga de las barras borradas (las cargas en barras de `/frame2d`). */
  onElementsRemoved?: (get: Getter, set: Setter, ids: string[]) => void;
}) {
  const { nodesBase, elementsBase } = config;

  const atomAddNodeAt = atom(null, (get, set, at: { x: number; z: number }): string => {
    set(config.addNode);
    const id = get(nodesBase).at(-1)!.id;
    set(nodesBase, (nodes) => moveNode(nodes, id, at));
    return id;
  });

  const atomAddBarBetween = atom(null, (get, set, { from, to }: { from: string; to: string }): boolean => {
    if (!canAddBar(get(elementsBase), from, to)) return false;
    set(config.addElement);
    const id = get(elementsBase).at(-1)!.id;
    set(elementsBase, (elements) => elements.map((e) => (e.id === id ? { ...e, fromNodeId: from, toNodeId: to } : e)));
    return true;
  });

  const atomMoveNode = atom(null, (get, set, { id, at }: { id: string; at: { x: number; z: number } }) => {
    set(nodesBase, (nodes) => moveNode(nodes, id, at));
  });

  const atomRemoveNodeWithBars = atom(null, (get, set, id: string) => {
    const result = removeNode(get(nodesBase), get(elementsBase), id);
    set(nodesBase, result.nodes);
    set(elementsBase, result.elements);
    if (result.removedElementIds.length > 0) config.onElementsRemoved?.(get, set, result.removedElementIds);
  });

  const atomRemoveBar = atom(null, (get, set, id: string) => {
    set(elementsBase, (elements) => elements.filter((e) => e.id !== id));
    config.onElementsRemoved?.(get, set, [id]);
  });

  /** Reemplaza nudos y barras por los del generador. */
  const atomApplyGenerated = atom(null, (get, set, model: GeneratedModel) => {
    const like = get(elementsBase).at(-1);
    const removed = get(elementsBase).map((e) => e.id);
    set(nodesBase, []);
    set(elementsBase, []);
    config.onElementsRemoved?.(get, set, removed);
    const ids = model.nodes.map((node) => {
      const id = set(atomAddNodeAt, node);
      set(nodesBase, (nodes) => nodes.map((n) => (n.id === id ? { ...n, ...config.support(node.support) } : n)));
      return id;
    });
    model.bars.forEach((bar, i) => {
      set(atomAddBarBetween, { from: ids[bar.from], to: ids[bar.to] });
      // La primera toma la sección que había; las demás la heredan de la anterior.
      if (i === 0 && like) {
        set(elementsBase, (elements) => elements.map((e, j) => (j === 0 ? { ...e, ...config.section(like) } : e)));
      }
    });
  });

  return { atomAddNodeAt, atomAddBarBetween, atomMoveNode, atomRemoveNodeWithBars, atomRemoveBar, atomApplyGenerated };
}
