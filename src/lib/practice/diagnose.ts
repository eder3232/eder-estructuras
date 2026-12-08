/**
 * Por qué un número está mal, no solo que está mal: los errores del método
 * matricial son pocos y siempre los mismos, y cada uno se corrige distinto.
 *
 * Se prueba en orden, del más específico al más general: lo que el ejercicio
 * sabe de sí mismo (`alternatives`: el valor sin transformar, el aporte de una
 * sola barra…), el signo, el doble o la mitad, el valor de otra celda.
 */
export interface Alternative {
  value: number;
  reason: string;
}

const close = (a: number, b: number, tolerance = 0.005) =>
  Math.abs(a - b) <= Math.max(Math.abs(b) * tolerance, 1e-9);

export function diagnoseValue(
  value: number,
  expected: number,
  {
    alternatives = [],
    otherCells = [],
  }: {
    alternatives?: readonly Alternative[];
    /** Los valores de las demás celdas, con su nombre: «es el de otra celda». */
    otherCells?: readonly { label: string; value: number }[];
  } = {},
): string | null {
  if (close(value, expected)) return null;
  for (const alternative of alternatives) {
    if (!close(alternative.value, expected) && close(value, alternative.value)) return alternative.reason;
  }
  if (expected !== 0 && close(value, -expected)) {
    return "Tiene el signo cambiado. Fijate si es un término de la diagonal (positivo) o un cruce entre los dos extremos (negativo), y el signo de c y s.";
  }
  if (Math.abs(expected) < 1e-9) {
    return "Esta celda vale cero: no hay rigidez que la conecte (o los términos se cancelan).";
  }
  if (close(value, 2 * expected)) return "Es el doble de lo que va. ¿Sumaste dos veces el mismo término?";
  if (close(value, expected / 2)) return "Es la mitad de lo que va. ¿Falta sumar un término?";
  const other = otherCells.find((cell) => !close(cell.value, expected) && close(value, cell.value));
  if (other) return `Es el valor de ${other.label}: ¿fila o columna cambiada?`;
  return null;
}

/**
 * Qué pasó en «¿dónde aporta esta barra?»: la barra suma en el producto
 * cruzado de sus grados de libertad, así que lo que falta es la diagonal o un
 * cruce entre dos de ellos, y lo que sobra es una fila o columna de otro nudo.
 */
export function diagnosePositions(
  missing: readonly [number, number][],
  extra: readonly [number, number][],
): string[] {
  const reasons: string[] = [];
  if (missing.some(([r, c]) => r === c)) {
    reasons.push("Falta parte de la diagonal: cada grado de libertad de la barra se cruza también consigo mismo.");
  }
  if (missing.some(([r, c]) => r !== c)) {
    reasons.push(
      "Faltan cruces: la barra suma en la fila de cada uno de sus grados de libertad con la columna de cada uno de los otros, también los del otro nudo.",
    );
  }
  if (extra.length > 0) {
    reasons.push(
      "Sobran celdas: la barra suma solo donde la fila y la columna son grados de libertad de sus dos nudos. Tomar filas o columnas enteras es el error típico.",
    );
  }
  return reasons;
}
