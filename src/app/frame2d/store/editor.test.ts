import { createStore } from "jotai";
import { describe, expect, it } from "vitest";

import { portalFrame } from "@/lib/editor/generators";
import { frame2DEditor as editor } from "./editor";
import { atomElements } from "./elements";
import { atomAddLoad, atomLoads } from "./loads";
import { atomNodes } from "./nodes";

describe("el editor gráfico de /frame2d escribe en las mismas filas que las tablas", () => {
  it("un nudo dibujado es una fila más, con el nombre libre y libre de apoyos", () => {
    const store = createStore();
    const before = store.get(atomNodes).length;
    const id = store.set(editor.atomAddNodeAt, { x: 7, z: 2 });
    const node = store.get(atomNodes).find((n) => n.id === id)!;
    expect(store.get(atomNodes)).toHaveLength(before + 1);
    expect(node).toMatchObject({ x: 7, z: 2, restrainedX: false, restrainedR: false, forceX: 0 });
  });

  it("una barra dibujada hereda la sección y no se duplica", () => {
    const store = createStore();
    const [a, b] = store.get(atomNodes);
    const last = store.get(atomElements).at(-1)!;
    const id = store.set(editor.atomAddNodeAt, { x: 9, z: 0 });
    expect(store.set(editor.atomAddBarBetween, { from: b.id, to: id })).toBe(true);
    expect(store.get(atomElements).at(-1)).toMatchObject({ fromNodeId: b.id, toNodeId: id, inertia: last.inertia });
    expect(store.set(editor.atomAddBarBetween, { from: id, to: b.id })).toBe(false);
    expect(store.set(editor.atomAddBarBetween, { from: a.id, to: a.id })).toBe(false);
  });

  it("borrar un nudo se lleva sus barras y las cargas de esas barras", () => {
    const store = createStore();
    const node = store.get(atomNodes)[1];
    const bars = store.get(atomElements).filter((e) => e.fromNodeId === node.id || e.toNodeId === node.id);
    store.set(atomAddLoad, { elementId: bars[0].id });
    store.set(editor.atomRemoveNodeWithBars, node.id);
    expect(store.get(atomNodes).some((n) => n.id === node.id)).toBe(false);
    expect(store.get(atomElements).some((e) => bars.some((b) => b.id === e.id))).toBe(false);
    expect(store.get(atomLoads).some((l) => bars.some((b) => b.id === l.elementId))).toBe(false);
  });

  it("generar un pórtico reemplaza el modelo, con la base empotrada", () => {
    const store = createStore();
    store.set(editor.atomApplyGenerated, portalFrame({ bays: 1, stories: 2, bayWidth: 4, storyHeight: 3, base: "fixed" }));
    const nodes = store.get(atomNodes);
    expect(nodes.map((n) => n.name)).toEqual(["v1", "v2", "v3", "v4", "v5", "v6"]);
    expect(nodes.filter((n) => n.restrainedR).map((n) => n.z)).toEqual([0, 0]);
    expect(store.get(atomElements)).toHaveLength(6);
    expect(store.get(atomLoads)).toHaveLength(0);
  });
});
