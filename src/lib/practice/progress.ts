/**
 * Qué ejercicios ya resolvió el alumno, por sistema, guardado en el navegador.
 *
 * Es un **registro, no un puntaje**: no suma puntos, no hay rachas ni nada que
 * perder. Sirve para saber por dónde se iba y qué falta probar (la decisión
 * está en `docs/ux-movil-plan.md`).
 */
const KEY = (system: string) => `eder-estructuras:practica:${system}`;

const listeners = new Set<() => void>();
const cache = new Map<string, ReadonlySet<string>>();
const EMPTY: ReadonlySet<string> = new Set();

function read(system: string): ReadonlySet<string> {
  const cached = cache.get(system);
  if (cached) return cached;
  let solved: ReadonlySet<string> = EMPTY;
  try {
    const raw = localStorage.getItem(KEY(system));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(list)) solved = new Set(list.filter((id): id is string => typeof id === "string"));
  } catch {
    // Sin localStorage (modo privado) o con basura: arranca vacío.
  }
  cache.set(system, solved);
  return solved;
}

export function solvedExercises(system: string): ReadonlySet<string> {
  return typeof window === "undefined" ? EMPTY : read(system);
}

export function markSolved(system: string, id: string) {
  const current = read(system);
  if (current.has(id)) return;
  const next = new Set(current).add(id);
  cache.set(system, next);
  try {
    localStorage.setItem(KEY(system), JSON.stringify([...next]));
  } catch {
    // Sin lugar o sin permiso: queda en memoria hasta recargar.
  }
  listeners.forEach((listener) => listener());
}

export function forgetProgress(system: string) {
  cache.set(system, EMPTY);
  try {
    localStorage.removeItem(KEY(system));
  } catch {
    // idem
  }
  listeners.forEach((listener) => listener());
}

export function subscribeProgress(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
