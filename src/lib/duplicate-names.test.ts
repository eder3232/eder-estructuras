import { describe, expect, it } from "vitest";

import { duplicateNameErrors } from "./duplicate-names";

describe("duplicateNameErrors", () => {
  it("señala la segunda aparición y las siguientes, no la primera", () => {
    const errors = duplicateNameErrors(
      [
        { id: "a", name: "v1" },
        { id: "b", name: "v2" },
        { id: "c", name: "v1" },
        { id: "d", name: " v1 " },
      ],
      "node",
      "nudo",
    );
    expect(errors.map((e) => e.refId)).toEqual(["c", "d"]);
    expect(errors[0]).toMatchObject({ source: "node", severity: "error", refName: "v1" });
    expect(errors[0].message).toContain("«v1»");
  });

  it("sin repetidos no dice nada, y un nombre vacío no cuenta como repetido", () => {
    expect(duplicateNameErrors([{ id: "a", name: "e1" }, { id: "b", name: "e2" }], "element", "barra")).toEqual([]);
    expect(duplicateNameErrors([{ id: "a", name: "" }, { id: "b", name: "" }], "element", "barra")).toEqual([]);
  });
});
