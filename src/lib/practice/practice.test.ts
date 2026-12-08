import { describe, expect, it } from "vitest";

import { diagnosePositions, diagnoseValue } from "./diagnose";
import { randomBar } from "./random";

describe("diagnoseValue: por qué está mal", () => {
  it("bien no tiene diagnóstico", () => {
    expect(diagnoseValue(10.01, 10)).toBeNull();
  });

  it("primero lo que sabe el ejercicio (el valor sin transformar)", () => {
    expect(diagnoseValue(100, 64, { alternatives: [{ value: 100, reason: "sin transformar" }] })).toBe("sin transformar");
  });

  it("el signo, el doble, la mitad, otra celda", () => {
    expect(diagnoseValue(-5, 5)).toMatch(/signo/);
    expect(diagnoseValue(10, 5)).toMatch(/doble/);
    expect(diagnoseValue(2.5, 5)).toMatch(/mitad/);
    expect(diagnoseValue(7, 5, { otherCells: [{ label: "v1x · v2z", value: 7 }] })).toMatch(/v1x · v2z/);
    expect(diagnoseValue(3, 0)).toMatch(/vale cero/);
    expect(diagnoseValue(3.7, 5)).toBeNull();
  });
});

describe("diagnosePositions", () => {
  it("distingue diagonal, cruces y sobrantes", () => {
    expect(diagnosePositions([[0, 0]], [])).toHaveLength(1);
    expect(diagnosePositions([[0, 2]], [[5, 5]])).toEqual([expect.stringMatching(/cruces/), expect.stringMatching(/Sobran/)]);
  });
});

describe("randomBar", () => {
  it("la misma semilla da la misma barra, y nunca de largo cero", () => {
    expect(randomBar(4182)).toEqual(randomBar(4182));
    for (let seed = 1000; seed < 1200; seed++) {
      const { from, to } = randomBar(seed);
      expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(0);
    }
  });
});
