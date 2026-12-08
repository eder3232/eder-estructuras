// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SystemTabs, usePanelPart } from "./system-tabs";

function Panel() {
  const { title, shows } = usePanelPart();
  return (
    <p>
      {title}: {["dof", "assembly", "partition", "internal", "equilibrium"].filter(shows).join(",")}
    </p>
  );
}

afterEach(cleanup);

describe("SystemTabs", () => {
  it("reparte el panel: el método en Procedimiento, el resto en Resultados, y la pestaña va a la URL", async () => {
    window.history.replaceState(null, "", "/frame2d");
    const user = userEvent.setup();
    render(<SystemTabs model={<p>tablas</p>} results={<Panel />} procedure={<Panel />} />);

    // Las tres quedan montadas: se esconden, no se desmontan.
    expect(screen.getByText("tablas")).toBeTruthy();
    expect(screen.getByText("Resultados: internal,equilibrium")).toBeTruthy();
    expect(screen.getByText("Procedimiento: dof,assembly,partition")).toBeTruthy();

    await user.click(screen.getByRole("tab", { name: "Procedimiento" }));
    expect(window.location.search).toBe("?tab=procedimiento");
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Procedimiento");

    await user.click(screen.getByRole("tab", { name: "Modelo" }));
    expect(window.location.search).toBe("");
  });

  it("abre en la pestaña de la URL", () => {
    window.history.replaceState(null, "", "/frame2d?tab=resultados");
    render(<SystemTabs model={null} results={null} procedure={null} />);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Resultados");
  });
});
