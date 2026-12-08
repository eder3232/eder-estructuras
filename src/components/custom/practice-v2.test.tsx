// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, afterEach, describe, expect, it } from "vitest";

import { loadEvaluator } from "@/lib/formula";

import { ValuesQuiz } from "./matrix-quiz";
import { PracticeHub } from "./practice-hub";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// El parser de cuentas se carga aparte (ver `lib/formula.ts`); acá se espera de antemano.
beforeAll(async () => {
  await loadEvaluator();
});

describe("práctica v2", () => {
  it("explica por qué una celda está mal, no solo que está mal", async () => {
    const user = userEvent.setup();
    render(
      <ValuesQuiz
        rowLabels={["a"]}
        colLabels={["b"]}
        expected={[[-64]]}
        title="t"
        alternatives={() => [{ value: -100, reason: "Es EA/L sin transformar." }]}
      />,
    );
    await user.type(screen.getByRole("textbox", { name: "a con b" }), "-100");
    await user.click(screen.getByRole("button", { name: "Verificar" }));
    expect(screen.getByText(/sin transformar/)).toBeTruthy();

    await user.clear(screen.getByRole("textbox", { name: "a con b" }));
    await user.type(screen.getByRole("textbox", { name: "a con b" }), "64");
    await user.click(screen.getByRole("button", { name: "Verificar" }));
    expect(screen.getByText(/signo cambiado/)).toBeTruthy();
  });

  it("la pista es la de la celda donde se está escribiendo", async () => {
    const user = userEvent.setup();
    render(
      <ValuesQuiz
        rowLabels={["r0", "r1"]}
        colLabels={["c0"]}
        expected={[[1], [2]]}
        title="t"
        hint={(row) => `fórmula de la fila ${row}`}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Pista" }));
    await user.click(screen.getByRole("textbox", { name: "r1 con c0" }));
    expect(screen.getByText("fórmula de la fila 1")).toBeTruthy();
  });

  it("lo resuelto queda registrado con ✓, sin puntaje, y sobrevive a recargar", async () => {
    const user = userEvent.setup();
    const hub = (
      <PracticeHub
        system="test"
        exercises={[
          {
            id: "uno",
            label: "Uno",
            render: (solve) => <ValuesQuiz rowLabels={["a"]} colLabels={["b"]} expected={[[3]]} title="t" onSolved={() => solve("x")} />,
          },
        ]}
      />
    );
    render(hub);
    await user.click(screen.getByRole("switch", { name: "Modo práctica" }));
    await user.type(screen.getByRole("textbox", { name: "a con b" }), "1+2");
    await user.click(screen.getByRole("button", { name: "Verificar" }));
    expect(JSON.parse(localStorage.getItem("eder-estructuras:practica:test")!)).toEqual(["uno:x"]);
    expect(screen.getByText(/1 ejercicio en este sistema/)).toBeTruthy();
    expect(screen.queryByText(/punto|racha/i)).toBeNull();
  });
});
