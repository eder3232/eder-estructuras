import { describe, expect, it } from "vitest";

import { decodeModelLink, encodeModelLink, parseModelFile, toModelFile } from "./model-file";

const isModel = (v: unknown): v is { nodes: number[] } =>
  typeof v === "object" && v !== null && Array.isArray((v as { nodes?: unknown }).nodes);

describe("el modelo fuera de la app", () => {
  it("un archivo de otro sistema o incompleto no se carga, y dice por qué", () => {
    const good = JSON.stringify(toModelFile("frame2d", { nodes: [1] }));
    expect(parseModelFile(good, "frame2d", isModel)).toEqual({ ok: true, model: { nodes: [1] } });
    expect(parseModelFile(good, "armaduras-2d", isModel)).toMatchObject({ ok: false });
    expect(parseModelFile("{", "frame2d", isModel)).toMatchObject({ ok: false, reason: expect.stringContaining("JSON") });
    expect(parseModelFile(JSON.stringify(toModelFile("frame2d", { x: 1 })), "frame2d", isModel)).toMatchObject({ ok: false });
  });

  it("el enlace ida y vuelta, en caracteres que entran en una URL", async () => {
    const model = { nodes: Array.from({ length: 50 }, (_, i) => i) };
    const code = await encodeModelLink("frame2d", model);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeModelLink(code, "frame2d", isModel)).toEqual({ ok: true, model });
    expect(await decodeModelLink("basura", "frame2d", isModel)).toMatchObject({ ok: false });
  });
});
