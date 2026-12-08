import { describe, expect, it } from "vitest";

import { ModelHistory } from "./model-history";

describe("ModelHistory", () => {
  it("deshace y rehace, y un cambio nuevo borra lo que se podía rehacer", () => {
    const h = new ModelHistory<string>();
    h.record("a", 0);
    h.record("b", 1000);
    h.record("c", 2000);
    expect(h.undo()).toBe("b");
    h.record("b'", 2001); // la foto que puso el deshacer al restaurar
    expect(h.undo()).toBe("a");
    h.record("a'", 2002);
    expect(h.redo()).toBe("b'"); // la copia restaurada: mismo contenido
    h.record("b''", 2003);
    h.record("x", 5000);
    expect(h.getSnapshot()).toEqual({ canUndo: true, canRedo: false });
  });

  it("los cambios seguidos (un arrastre) se deshacen juntos", () => {
    const h = new ModelHistory<number>();
    h.record(0, 0);
    h.record(1, 1000);
    h.record(2, 1100);
    h.record(3, 1200);
    expect(h.undo()).toBe(0);
  });

  it("sin nada que deshacer devuelve null", () => {
    const h = new ModelHistory<number>();
    h.record(0, 0);
    expect(h.undo()).toBeNull();
    expect(h.getSnapshot().canUndo).toBe(false);
  });
});
