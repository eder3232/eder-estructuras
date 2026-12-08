/**
 * Los números que se escriben a mano (tablas, ejercicios), que aceptan cuentas
 * como `2e7*0.003/5` o `sqrt(2)`.
 *
 * El parser de mathjs (`evaluate`) es el 70 % de mathjs: ~450 KB contra los
 * ~215 KB de lo que usa el motor (`inv`, `multiply`…). Por eso no va en el
 * paquete de la página: un número común se lee acá mismo, y el parser se baja
 * en segundo plano la primera vez que hace falta —en la práctica, al tocar una
 * celda, mucho antes de terminar de escribir—.
 */
type Evaluate = (expression: string) => unknown;

let evaluator: Evaluate | null = null;
let loading: Promise<Evaluate> | null = null;
const listeners = new Set<() => void>();

/** Baja el parser (una sola vez). Llamarlo de antemano es gratis. */
export function loadEvaluator(): Promise<Evaluate> {
  loading ??= import("./formula-evaluate").then((module) => {
    evaluator = module.evaluate as Evaluate;
    listeners.forEach((listener) => listener());
    return evaluator;
  });
  return loading;
}

/** Para `useSyncExternalStore`: avisa cuando el parser terminó de cargar. */
export function subscribeEvaluator(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const isEvaluatorLoaded = () => evaluator !== null;

const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

const toFinite = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * El valor de lo escrito, ya: `null` si no es un número, y `undefined` si es
 * una cuenta y el parser todavía no llegó (y lo pide).
 */
export function evaluateNow(raw: string): number | null | undefined {
  const text = raw.trim();
  if (PLAIN_NUMBER.test(text)) return Number(text);
  if (!evaluator) {
    void loadEvaluator();
    return undefined;
  }
  try {
    return toFinite(evaluator(text));
  } catch {
    return null;
  }
}

/** El valor de lo escrito, esperando al parser si hace falta. */
export async function evaluateNumber(raw: string): Promise<number | null> {
  const now = evaluateNow(raw);
  if (now !== undefined) return now;
  await loadEvaluator();
  return evaluateNow(raw) ?? null;
}
