import { describe, expect, it } from "vitest";

import { nearestSegment, valueAt } from "./probe";

describe("nearestSegment", () => {
  const segments = [
    { id: "viga", a: { x: 0, y: 0 }, b: { x: 4, y: 0 } },
    { id: "columna", a: { x: 4, y: 0 }, b: { x: 4, y: 3 } },
  ];

  it("encuentra la barra más cercana y dónde cae la proyección", () => {
    expect(nearestSegment({ x: 1, y: 0.2 }, segments, 0.5)).toMatchObject({ id: "viga", t: 0.25 });
    expect(nearestSegment({ x: 3.9, y: 1.5 }, segments, 0.5)).toMatchObject({ id: "columna", t: 0.5 });
  });

  it("lejos de todo no lee nada, y la proyección no sale de la barra", () => {
    expect(nearestSegment({ x: 2, y: 2 }, segments, 0.5)).toBeNull();
    expect(nearestSegment({ x: -0.3, y: 0 }, segments, 0.5)).toMatchObject({ id: "viga", t: 0 });
  });
});

describe("valueAt", () => {
  const points = [
    { x: 0, value: 10 },
    { x: 2, value: 0 },
    { x: 2, value: -5 },
    { x: 4, value: -5 },
  ];

  it("interpola entre muestras y se queda en los extremos", () => {
    expect(valueAt(points, 1)).toBe(5);
    expect(valueAt(points, 3)).toBe(-5);
    expect(valueAt(points, -1)).toBe(10);
    expect(valueAt(points, 9)).toBe(-5);
  });

  it("en un salto devuelve el valor de antes", () => {
    expect(valueAt(points, 2)).toBe(0);
  });
});
