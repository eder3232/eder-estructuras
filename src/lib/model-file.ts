/**
 * El modelo fuera de la app: un archivo `.json` para guardar o mandar, y un
 * enlace que lo lleva adentro (cierra N1, que pedía poder sacar el trabajo del
 * navegador).
 *
 * El archivo dice **de qué sistema es**: importar un pórtico en la página de
 * armaduras tiene que fallar con un mensaje, no cargar algo a medias. La forma
 * la valida la misma guarda que usa `localStorage` (`isPersistedModel` de cada
 * sistema).
 */
export interface ModelFile<M> {
  app: "eder-estructuras";
  system: string;
  model: M;
}

export function toModelFile<M>(system: string, model: M): ModelFile<M> {
  return { app: "eder-estructuras", system, model };
}

export type ParsedModel<M> = { ok: true; model: M } | { ok: false; reason: string };

export function parseModelFile<M>(text: string, system: string, isModel: (v: unknown) => v is M): ParsedModel<M> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "El archivo no es un JSON válido." };
  }
  const file = data as Partial<ModelFile<unknown>>;
  if (file?.app !== "eder-estructuras") return { ok: false, reason: "El archivo no es un modelo de Eder Estructuras." };
  if (file.system !== system) {
    return { ok: false, reason: `El archivo es de «${file.system}», no de este sistema.` };
  }
  if (!isModel(file.model)) return { ok: false, reason: "El modelo del archivo está incompleto o es de otra versión." };
  return { ok: true, model: file.model };
}

// ── El enlace: JSON comprimido (deflate) en base64url, en el fragmento (#) ──
// En el fragmento y no en la query: no viaja al servidor, y el sitio es estático.

export const LINK_PARAM = "modelo";

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export async function encodeModelLink<M>(system: string, model: M): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(toModelFile(system, model)));
  return toBase64Url(await pipe(json, new CompressionStream("deflate-raw")));
}

export async function decodeModelLink<M>(
  code: string,
  system: string,
  isModel: (v: unknown) => v is M,
): Promise<ParsedModel<M>> {
  try {
    const json = await pipe(fromBase64Url(code), new DecompressionStream("deflate-raw"));
    return parseModelFile(new TextDecoder().decode(json), system, isModel);
  } catch {
    return { ok: false, reason: "El enlace está cortado o no es de un modelo." };
  }
}
