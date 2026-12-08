import { describe, expect, it } from "vitest";

import { evaluateNow, evaluateNumber, isEvaluatorLoaded } from "./formula";

describe("números escritos a mano", () => {
  it("un número común se lee sin bajar el parser", () => {
    expect(evaluateNow("-2.5e3")).toBe(-2500);
    expect(evaluateNow(" .5 ")).toBe(0.5);
    expect(isEvaluatorLoaded()).toBe(false);
  });

  it("una cuenta espera al parser, y después se lee al instante", async () => {
    expect(await evaluateNumber("2e7*0.003/5")).toBeCloseTo(12000);
    expect(evaluateNow("sqrt(16)")).toBe(4);
    expect(evaluateNow("hola")).toBeNull();
    expect(evaluateNow("[1, 2]")).toBeNull();
  });
});
