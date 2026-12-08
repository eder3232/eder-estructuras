/**
 * El ajuste del puntero al dibujar: lo que hace que dos toques imprecisos con el
 * dedo den una barra de 3.00 y no de 2.97.
 *
 * En coordenadas **del modelo** (`x`, `z` hacia arriba). Por orden de
 * prioridad: un nudo existente, el punto medio de una barra, la dirección
 * 0/45/90° desde donde arrancó la barra que se dibuja, y la cuadrícula.
 */
export interface ModelPoint {
  x: number;
  z: number;
}

export type SnapKind = "node" | "midpoint" | "angle" | "grid";

export interface Snap {
  point: ModelPoint;
  kind: SnapKind;
  /** Solo con `kind: "node"`: el nudo al que se pegó. */
  nodeId?: string;
}

export interface SnapOptions {
  /** Radio de atracción, en unidades del modelo (unos 20 px convertidos). */
  tolerance: number;
  gridStep: number;
  /** Desde dónde se dibuja la barra: activa el ajuste a 0°, 45°, 90°… */
  from?: ModelPoint;
  /** El nudo que se está arrastrando: no se atrae a sí mismo. */
  ignoreNodeId?: string;
}

const ANGLE_TOLERANCE = (6 * Math.PI) / 180;

/** Limpia el ruido de coma flotante: `0.30000000000000004` → `0.3`. */
export const clean = (v: number) => Number(v.toPrecision(12));

const roundTo = (v: number, step: number) => clean(Math.round(v / step) * step);

export function snapPoint(
  nodes: readonly { id: string; x: number; z: number }[],
  bars: readonly { fromNodeId: string; toNodeId: string }[],
  raw: ModelPoint,
  { tolerance, gridStep, from, ignoreNodeId }: SnapOptions,
): Snap {
  let best: { id: string; d: number } | null = null;
  for (const n of nodes) {
    if (n.id === ignoreNodeId) continue;
    const d = Math.hypot(n.x - raw.x, n.z - raw.z);
    if (d <= tolerance && (!best || d < best.d)) best = { id: n.id, d };
  }
  if (best) {
    const n = nodes.find((node) => node.id === best!.id)!;
    return { point: { x: n.x, z: n.z }, kind: "node", nodeId: n.id };
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const bar of bars) {
    if (ignoreNodeId && (bar.fromNodeId === ignoreNodeId || bar.toNodeId === ignoreNodeId)) continue;
    const a = byId.get(bar.fromNodeId);
    const b = byId.get(bar.toNodeId);
    if (!a || !b) continue;
    const mid = { x: clean((a.x + b.x) / 2), z: clean((a.z + b.z) / 2) };
    if (Math.hypot(mid.x - raw.x, mid.z - raw.z) <= tolerance) return { point: mid, kind: "midpoint" };
  }

  if (from) {
    const dx = raw.x - from.x;
    const dz = raw.z - from.z;
    const length = Math.hypot(dx, dz);
    if (length > 0) {
      const angle = Math.atan2(dz, dx);
      const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      if (Math.abs(angle - snapped) <= ANGLE_TOLERANCE) {
        // Sobre la dirección, el largo va a la cuadrícula: a 45° eso da los
        // catetos enteros, que es lo que se quiere al dibujar una diagonal.
        const diagonal = Math.abs(Math.sin(snapped) * Math.cos(snapped)) > 0.1;
        const step = diagonal ? gridStep * Math.SQRT2 : gridStep;
        const L = Math.max(Math.round(length / step) * step, step);
        return {
          point: { x: clean(from.x + L * Math.cos(snapped)), z: clean(from.z + L * Math.sin(snapped)) },
          kind: "angle",
        };
      }
    }
  }

  return { point: { x: roundTo(raw.x, gridStep), z: roundTo(raw.z, gridStep) }, kind: "grid" };
}

/**
 * Un paso de cuadrícula «redondo» (1, 2 o 5 × 10ⁿ) para que entren unas
 * `divisions` divisiones en `extent`.
 */
export function niceStep(extent: number, divisions = 12): number {
  const raw = Math.max(extent, 1e-9) / divisions;
  const power = 10 ** Math.floor(Math.log10(raw));
  const m = raw / power;
  return clean((m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * power);
}
