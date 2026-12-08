/**
 * Las operaciones del editor gráfico, puras y sobre las **mismas filas** que
 * editan las tablas: dibujar y tipear escriben en el mismo lugar, así que las
 * dos vistas no se pueden desincronizar.
 *
 * Genéricas en el tipo de fila: cada sistema crea las filas nuevas con sus
 * propias acciones (las mismas de los botones «+» de las tablas).
 */
export interface EditableNode {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface EditableBar {
  id: string;
  name: string;
  fromNodeId: string;
  toNodeId: string;
}

/**
 * Si tiene sentido una barra entre dos nudos: no si los dos extremos son el
 * mismo nudo, ni si ya hay una barra entre esos dos (en cualquier sentido).
 */
export function canAddBar(elements: readonly EditableBar[], fromNodeId: string, toNodeId: string): boolean {
  if (fromNodeId === toNodeId) return false;
  return !elements.some(
    (e) =>
      (e.fromNodeId === fromNodeId && e.toNodeId === toNodeId) ||
      (e.fromNodeId === toNodeId && e.toNodeId === fromNodeId),
  );
}

/** El nudo más cercano a `p`, a menos de `tolerance`. */
export function hitNode<N extends EditableNode>(nodes: readonly N[], p: { x: number; z: number }, tolerance: number) {
  let best: { node: N; d: number } | null = null;
  for (const node of nodes) {
    const d = Math.hypot(node.x - p.x, node.z - p.z);
    if (d <= tolerance && (!best || d < best.d)) best = { node, d };
  }
  return best?.node ?? null;
}

/** La barra más cercana a `p`, a menos de `tolerance` de su eje. */
export function hitBar<E extends EditableBar>(
  nodes: readonly EditableNode[],
  elements: readonly E[],
  p: { x: number; z: number },
  tolerance: number,
) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let best: { bar: E; d: number } | null = null;
  for (const bar of elements) {
    const a = byId.get(bar.fromNodeId);
    const b = byId.get(bar.toNodeId);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length2 = dx * dx + dz * dz;
    const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / length2));
    const d = Math.hypot(a.x + t * dx - p.x, a.z + t * dz - p.z);
    if (d <= tolerance && (!best || d < best.d)) best = { bar, d };
  }
  return best?.bar ?? null;
}

export function moveNode<N extends EditableNode>(nodes: readonly N[], id: string, at: { x: number; z: number }): N[] {
  return nodes.map((n) => (n.id === id ? { ...n, x: at.x, z: at.z } : n));
}

/** Borra un nudo **y las barras que llegan a él**: una barra a un nudo que no existe es un error, no un dibujo. */
export function removeNode<N extends EditableNode, E extends EditableBar>(
  nodes: readonly N[],
  elements: readonly E[],
  id: string,
): { nodes: N[]; elements: E[]; removedElementIds: string[] } {
  const removed = elements.filter((e) => e.fromNodeId === id || e.toNodeId === id).map((e) => e.id);
  return {
    nodes: nodes.filter((n) => n.id !== id),
    elements: elements.filter((e) => !removed.includes(e.id)),
    removedElementIds: removed,
  };
}

export function removeBar<E extends EditableBar>(elements: readonly E[], id: string): E[] {
  return elements.filter((e) => e.id !== id);
}
