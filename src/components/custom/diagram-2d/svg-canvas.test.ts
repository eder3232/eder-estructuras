import { describe, expect, it } from "vitest";

import { zoomAround, zoomedBox } from "./svg-canvas";

const fit = { minX: 0, minY: 0, width: 10, height: 10 };

describe("el acercamiento del lienzo", () => {
  it("sin acercar se ve el encuadre ajustado, y volver a k = 1 es volver a él", () => {
    expect(zoomedBox(fit, null)).toEqual(fit);
    const zoomed = zoomAround(fit, null, 2);
    expect(zoomAround(fit, zoomed, 0.5)).toBeNull();
    // No se aleja más allá del ajustado.
    expect(zoomAround(fit, null, 0.5)).toBeNull();
  });

  it("acercar sobre un punto lo deja quieto", () => {
    const zoom = zoomAround(fit, null, 2, { x: 2, y: 3 });
    const box = zoomedBox(fit, zoom);
    expect(box.width).toBe(5);
    // El punto (2, 3) sigue en la misma fracción del lienzo: 20 % y 30 %.
    expect((2 - box.minX) / box.width).toBeCloseTo(0.2);
    expect((3 - box.minY) / box.height).toBeCloseTo(0.3);
  });

  it("es relativo al encuadre: si el dibujo crece, la vista lo sigue", () => {
    const zoom = zoomAround(fit, null, 2);
    const bigger = zoomedBox({ minX: 0, minY: 0, width: 20, height: 20 }, zoom);
    expect(bigger).toEqual({ minX: 5, minY: 5, width: 10, height: 10 });
  });
});
