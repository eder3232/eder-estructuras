import { describe, expect, it } from "vitest";

import { niceStep, snapPoint } from "./snapping";

const nodes = [
  { id: "a", x: 0, z: 0 },
  { id: "b", x: 4, z: 0 },
];
const bars = [{ fromNodeId: "a", toNodeId: "b" }];
const options = { tolerance: 0.3, gridStep: 0.5 };

describe("snapPoint", () => {
  it("se pega a un nudo antes que a nada", () => {
    expect(snapPoint(nodes, bars, { x: 3.9, z: 0.1 }, options)).toMatchObject({ kind: "node", nodeId: "b" });
  });

  it("después al punto medio de una barra", () => {
    expect(snapPoint(nodes, bars, { x: 2.1, z: -0.1 }, options)).toMatchObject({ kind: "midpoint", point: { x: 2, z: 0 } });
  });

  it("dibujando una barra, a 45° con los catetos en la cuadrícula", () => {
    const snap = snapPoint(nodes, bars, { x: 1.55, z: 1.45 }, { ...options, from: { x: 0, z: 0 } });
    expect(snap.kind).toBe("angle");
    expect(snap.point).toEqual({ x: 1.5, z: 1.5 });
  });

  it("si no, a la cuadrícula, sin ruido de coma flotante", () => {
    expect(snapPoint(nodes, bars, { x: 0.29 + 1, z: 2.74 }, { ...options, gridStep: 0.1 }).point).toEqual({ x: 1.3, z: 2.7 });
  });

  it("no se atrae al nudo que se está arrastrando", () => {
    expect(snapPoint(nodes, bars, { x: 0.1, z: 0 }, { ...options, ignoreNodeId: "a" }).kind).toBe("grid");
  });
});

describe("niceStep", () => {
  it("elige 1, 2 o 5 por una potencia de diez", () => {
    expect(niceStep(12)).toBe(1);
    expect(niceStep(30)).toBe(2);
    expect(niceStep(0.6)).toBe(0.05);
  });
});
