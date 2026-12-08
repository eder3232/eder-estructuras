/**
 * Ejercicios al azar **con semilla**: el mismo número da siempre el mismo
 * ejercicio, así que un profesor puede dictar «el 4182» y todos resuelven lo
 * mismo, y el alumno puede volver a uno que le costó.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RandomBar {
  seed: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
  area: number;
  elasticity: number;
  inertia: number;
}

const pick = <T>(random: () => number, list: readonly T[]) => list[Math.floor(random() * list.length)];

/**
 * Una barra con números de pizarrón: catetos enteros (así c y s salen de un
 * triángulo 3-4-5 o parecido, o la barra es horizontal o vertical), y
 * secciones y materiales redondos.
 */
export function randomBar(seed: number): RandomBar {
  const random = mulberry32(seed);
  const legs = [
    [3, 4],
    [4, 3],
    [6, 8],
    [5, 0],
    [0, 4],
    [4, 4],
    [5, 12],
    [-3, 4],
    [-4, 3],
    [8, -6],
  ] as const;
  const [dx, dz] = pick(random, legs);
  const x0 = Math.floor(random() * 4);
  const z0 = Math.floor(random() * 3);
  return {
    seed,
    from: { x: x0, z: z0 },
    to: { x: x0 + dx, z: z0 + dz },
    area: pick(random, [0.001, 0.002, 0.005, 0.01, 0.04]),
    elasticity: pick(random, [2e7, 2.1e7, 2e8, 2.5e6]),
    inertia: pick(random, [0.0001, 0.0002, 0.0005, 0.001]),
  };
}

export const newSeed = () => 1000 + Math.floor(Math.random() * 9000);
