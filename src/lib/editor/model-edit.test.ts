import { describe, expect, it } from "vitest";

import { canAddBar, hitBar, hitNode, moveNode, removeNode } from "./model-edit";

const node = (id: string, name: string, x: number, z: number) => ({ id, name, x, z });
const bar = (id: string, fromNodeId: string, toNodeId: string) => ({ id, name: id, fromNodeId, toNodeId });

describe("las operaciones del editor", () => {
  it("una barra no se repite ni se cierra sobre sí misma", () => {
    const elements = [bar("e1", "a", "b")];
    expect(canAddBar(elements, "b", "c")).toBe(true);
    expect(canAddBar(elements, "b", "a")).toBe(false);
    expect(canAddBar(elements, "a", "a")).toBe(false);
  });

  it("borrar un nudo se lleva sus barras", () => {
    const nodes = [node("a", "v1", 0, 0), node("b", "v2", 1, 0), node("c", "v3", 2, 0)];
    const elements = [bar("e1", "a", "b"), bar("e2", "b", "c")];
    const result = removeNode(nodes, elements, "c");
    expect(result.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(result.removedElementIds).toEqual(["e2"]);
    expect(result.elements.map((e) => e.id)).toEqual(["e1"]);
  });

  it("mover cambia solo ese nudo", () => {
    expect(moveNode([node("a", "v1", 0, 0), node("b", "v2", 1, 0)], "b", { x: 3, z: 4 })[1]).toMatchObject({ x: 3, z: 4 });
  });

  it("tocar: el nudo más cercano, o la barra si no hay nudo", () => {
    const nodes = [node("a", "v1", 0, 0), node("b", "v2", 4, 0)];
    const elements = [bar("e1", "a", "b")];
    expect(hitNode(nodes, { x: 3.9, z: 0.1 }, 0.3)?.id).toBe("b");
    expect(hitNode(nodes, { x: 2, z: 0.1 }, 0.3)).toBeNull();
    expect(hitBar(nodes, elements, { x: 2, z: 0.1 }, 0.3)?.id).toBe("e1");
    expect(hitBar(nodes, elements, { x: 2, z: 1 }, 0.3)).toBeNull();
  });
});
