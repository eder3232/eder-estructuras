import type { SvgPoint } from "./viewbox";

/** Un tramo del dibujo con su id: una barra ya proyectada. */
export interface ProbeSegment {
  id: string;
  a: SvgPoint;
  b: SvgPoint;
}

/**
 * La barra más cercana a `p` y dónde cae su proyección (`t` de 0 a 1), si está
 * a menos de `tolerance`. Es lo que hace que la lectura de N, V o M funcione
 * sobre el pórtico entero y no solo en una barra aislada: el cursor (o el dedo)
 * no tiene que caer exactamente sobre la línea.
 */
export function nearestSegment(
  p: SvgPoint,
  segments: readonly ProbeSegment[],
  tolerance: number,
): { id: string; t: number; distance: number } | null {
  let best: { id: string; t: number; distance: number } | null = null;
  for (const { id, a, b } of segments) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    if (length2 === 0) continue;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
    const distance = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    if (distance <= tolerance && (!best || distance < best.distance)) best = { id, t, distance };
  }
  return best;
}

/**
 * El valor de una curva muestreada en `x`, interpolando entre muestras. En un
 * salto (dos muestras en la misma `x`, como el corte bajo una carga puntual)
 * devuelve el valor de **antes** del salto, que es el del tramo de donde viene
 * el cursor si se lee de izquierda a derecha.
 */
export function valueAt(points: readonly { x: number; value: number }[], x: number): number {
  if (points.length === 0) return 0;
  if (x <= points[0].x) return points[0].value;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    if (x <= p1.x) {
      const span = p1.x - p0.x;
      return span === 0 ? p0.value : p0.value + ((x - p0.x) / span) * (p1.value - p0.value);
    }
  }
  return points[points.length - 1].value;
}
