import { clean } from "./snapping";

/**
 * Estructuras típicas de un curso, generadas en un paso: lo que lleva media
 * hora de tablas (un pórtico de 3 × 4 son 20 nudos y 27 barras) sale de cuatro
 * números.
 *
 * Devuelven **geometría y apoyos**, no filas: cada sistema la vuelca a su
 * formato con su fábrica (`toRows`). Los nombres siguen la convención de las
 * tablas: `v1…` y `e1…`.
 */
export type Support = "free" | "fixed" | "pinned" | "roller";

export interface GeneratedNode {
  key: number;
  name: string;
  x: number;
  z: number;
  support: Support;
}

export interface GeneratedBar {
  name: string;
  from: number;
  to: number;
}

export interface GeneratedModel {
  nodes: GeneratedNode[];
  bars: GeneratedBar[];
}

class Builder {
  nodes: GeneratedNode[] = [];
  bars: GeneratedBar[] = [];
  node(x: number, z: number, support: Support = "free") {
    const key = this.nodes.length;
    this.nodes.push({ key, name: `v${key + 1}`, x: clean(x), z: clean(z), support });
    return key;
  }
  bar(from: number, to: number) {
    this.bars.push({ name: `e${this.bars.length + 1}`, from, to });
  }
}

export interface PortalOptions {
  bays: number;
  stories: number;
  bayWidth: number;
  storyHeight: number;
  base: "fixed" | "pinned";
}

/** Pórtico de `bays` vanos por `stories` pisos: por piso, primero las columnas y después las vigas. */
export function portalFrame({ bays, stories, bayWidth, storyHeight, base }: PortalOptions): GeneratedModel {
  const b = new Builder();
  const grid: number[][] = [];
  for (let level = 0; level <= stories; level++) {
    grid.push([]);
    for (let col = 0; col <= bays; col++) {
      grid[level].push(b.node(col * bayWidth, level * storyHeight, level === 0 ? base : "free"));
    }
  }
  for (let level = 1; level <= stories; level++) {
    for (let col = 0; col <= bays; col++) b.bar(grid[level - 1][col], grid[level][col]);
    for (let col = 0; col < bays; col++) b.bar(grid[level][col], grid[level][col + 1]);
  }
  return { nodes: b.nodes, bars: b.bars };
}

export type TrussType = "pratt" | "howe" | "warren";

export interface TrussOptions {
  type: TrussType;
  /** Paneles: en Pratt y Howe se redondea a un número par (son simétricas). */
  panels: number;
  panelWidth: number;
  height: number;
}

/**
 * Armaduras de cuerdas paralelas, con un apoyo fijo y un rodillo.
 *
 * - **Pratt**: las diagonales bajan hacia el centro; con carga de gravedad
 *   trabajan a tracción y los montantes a compresión.
 * - **Howe**: al revés, suben hacia el centro (diagonales comprimidas).
 * - **Warren**: triángulos alternados, sin montantes.
 */
export function truss({ type, panels, panelWidth: d, height: h }: TrussOptions): GeneratedModel {
  const b = new Builder();
  if (type === "warren") {
    const n = Math.max(1, Math.round(panels));
    const bottom = Array.from({ length: n + 1 }, (_, i) =>
      b.node(i * d, 0, i === 0 ? "pinned" : i === n ? "roller" : "free"),
    );
    const top = Array.from({ length: n }, (_, i) => b.node((i + 0.5) * d, h));
    for (let i = 0; i < n; i++) b.bar(bottom[i], bottom[i + 1]);
    for (let i = 0; i < n - 1; i++) b.bar(top[i], top[i + 1]);
    for (let i = 0; i < n; i++) {
      b.bar(bottom[i], top[i]);
      b.bar(top[i], bottom[i + 1]);
    }
    return { nodes: b.nodes, bars: b.bars };
  }

  const n = Math.max(2, 2 * Math.round(panels / 2));
  const bottom = Array.from({ length: n + 1 }, (_, i) =>
    b.node(i * d, 0, i === 0 ? "pinned" : i === n ? "roller" : "free"),
  );
  // Arriba, del 1 al n−1: los extremos cierran con una barra inclinada.
  const top: number[] = [];
  for (let i = 1; i < n; i++) top[i] = b.node(i * d, h);
  for (let i = 0; i < n; i++) b.bar(bottom[i], bottom[i + 1]);
  for (let i = 1; i < n - 1; i++) b.bar(top[i], top[i + 1]);
  for (let i = 1; i < n; i++) b.bar(bottom[i], top[i]);
  b.bar(bottom[0], top[1]);
  b.bar(top[n - 1], bottom[n]);
  const half = n / 2;
  for (let i = 1; i < n - 1; i++) {
    const leftHalf = i < half;
    // Pratt: en la mitad izquierda, de arriba en i a abajo en i+1 (baja hacia el centro). Howe al revés.
    if (leftHalf === (type === "pratt")) b.bar(top[i], bottom[i + 1]);
    else b.bar(bottom[i], top[i + 1]);
  }
  return { nodes: b.nodes, bars: b.bars };
}

/** Vuelca el modelo generado a las filas de un sistema, con ids nuevos. */
export function toRows<N, E>(
  model: GeneratedModel,
  makeNode: (id: string, node: GeneratedNode) => N,
  makeBar: (id: string, name: string, fromNodeId: string, toNodeId: string) => E,
): { nodes: N[]; elements: E[] } {
  const ids = model.nodes.map(() => crypto.randomUUID());
  return {
    nodes: model.nodes.map((n) => makeNode(ids[n.key], n)),
    elements: model.bars.map((bar) => makeBar(crypto.randomUUID(), bar.name, ids[bar.from], ids[bar.to])),
  };
}
