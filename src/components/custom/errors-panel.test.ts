import { describe, expect, it } from "vitest";

import { visibleIssues, type DomainError, type DomainIssue } from "./errors-panel";

const warning: DomainIssue = { source: "node", refId: "a", message: "", severity: "warning" };
const error: DomainError = { source: "element", refId: "b", message: "", severity: "error" };
const mechanism: DomainError = { ...error, refId: "-", mechanism: {} as DomainError["mechanism"] };

describe("visibleIssues — lo que se dice junto a las tablas", () => {
  it("con resultados, los avisos; con error, los errores de datos sin el mecanismo", () => {
    expect(visibleIssues({ status: "ok", warnings: [warning] })).toEqual([warning]);
    expect(visibleIssues({ status: "error", errors: [error, mechanism] })).toEqual([error]);
    expect(visibleIssues({ status: "empty" })).toEqual([]);
  });
});
