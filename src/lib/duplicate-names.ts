import type { DomainError } from "@/components/custom/errors-panel";

/**
 * M2: dos filas con el mismo nombre.
 *
 * El motor no lo puede detectar —solo conoce ids, y los ids no se repiten—,
 * pero el nombre es lo que rotula cada fila y cada columna de las matrices:
 * dos nudos llamados `v1` dejan la `K` ambigua. Por eso es un **error** (sin
 * resultados) y no un aviso: lo que se mostraría no se podría leer.
 *
 * Se señala **la segunda aparición en adelante**: la primera es la que ya
 * estaba, y la fila marcada es la que hay que renombrar.
 */
export function duplicateNameErrors(
  rows: readonly { id: string; name: string }[],
  source: "node" | "element",
  noun: string,
): DomainError[] {
  const seen = new Map<string, string>();
  const errors: DomainError[] = [];
  for (const row of rows) {
    const key = row.name.trim();
    if (key === "") continue;
    if (seen.has(key)) {
      errors.push({
        source,
        refId: row.id,
        refName: row.name,
        severity: "error",
        message: `El nombre «${key}» ya lo usa otro ${noun}. Cada ${noun} necesita un nombre propio: es lo que rotula las filas y columnas de las matrices.`,
      });
    } else {
      seen.set(key, row.id);
    }
  }
  return errors;
}
