import { describe, expect, it } from "vitest";

import { portalFrame, truss } from "./generators";

describe("generadores", () => {
  it("un pórtico de 2 vanos × 3 pisos: 12 nudos, 9 columnas y 6 vigas, empotrado abajo", () => {
    const model = portalFrame({ bays: 2, stories: 3, bayWidth: 5, storyHeight: 3, base: "fixed" });
    expect(model.nodes).toHaveLength(12);
    expect(model.bars).toHaveLength(15);
    expect(model.nodes.filter((n) => n.support === "fixed").map((n) => n.z)).toEqual([0, 0, 0]);
    expect(model.nodes.at(-1)).toMatchObject({ x: 10, z: 9, name: "v12" });
  });

  it("las armaduras son isostáticas: b + r = 2n", () => {
    for (const type of ["pratt", "howe", "warren"] as const) {
      const model = truss({ type, panels: 6, panelWidth: 2, height: 2 });
      const r = model.nodes.reduce((sum, n) => sum + (n.support === "pinned" ? 2 : n.support === "roller" ? 1 : 0), 0);
      expect(model.bars.length + r).toBe(2 * model.nodes.length);
    }
  });

  it("Pratt y Howe tienen las diagonales al revés", () => {
    const pratt = truss({ type: "pratt", panels: 4, panelWidth: 1, height: 1 });
    const howe = truss({ type: "howe", panels: 4, panelWidth: 1, height: 1 });
    const diagonal = (m: typeof pratt, i: number) => {
      const bar = m.bars[i];
      const [a, b] = [m.nodes[bar.from], m.nodes[bar.to]];
      return Math.sign((b.z - a.z) * (b.x - a.x));
    };
    const last = pratt.bars.length - 1;
    expect(diagonal(pratt, last)).toBe(-diagonal(howe, last));
  });
});
