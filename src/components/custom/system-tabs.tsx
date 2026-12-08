"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SystemTab = "modelo" | "resultados" | "procedimiento";

const TABS: { value: SystemTab; label: string }[] = [
  { value: "modelo", label: "Modelo" },
  { value: "resultados", label: "Resultados" },
  { value: "procedimiento", label: "Procedimiento" },
];

// ── La pestaña vive en la URL (`?tab=`), para poder enlazarla ─────────────
//
// Con `useSyncExternalStore` y no con `useSearchParams`: en el export estático
// `useSearchParams` obliga a un `Suspense` que deja la página en blanco hasta
// hidratar, y la pestaña no es un dato de Next sino de la barra de direcciones.

const TAB_EVENT = "eder:tab";

function readTab(): SystemTab {
  const value = new URLSearchParams(window.location.search).get("tab");
  return TABS.some((t) => t.value === value) ? (value as SystemTab) : "modelo";
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(TAB_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(TAB_EVENT, onChange);
  };
}

/** La pestaña activa y cómo cambiarla. `replaceState`: cambiar de pestaña no es navegar. */
export function useSystemTab(): [SystemTab, (tab: SystemTab) => void] {
  const tab = useSyncExternalStore(subscribe, readTab, () => "modelo" as const);
  const setTab = (next: SystemTab) => {
    const url = new URL(window.location.href);
    if (next === "modelo") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(TAB_EVENT));
  };
  return [tab, setTab];
}

// ── Qué parte del panel de cálculo dibuja cada pestaña ─────────────────────

/**
 * El panel de cada sistema es **uno solo** y se dibuja dos veces: en
 * «Procedimiento» sus secciones del método (grados de libertad, ensamblaje,
 * partición) y en «Resultados» el resto. Así los estados sin resultados (vacío,
 * error, mecanismo) aparecen en las dos pestañas sin escribirlos dos veces.
 */
export type PanelPart = "all" | "procedure" | "results";

const PROCEDURE_SECTIONS = new Set(["dof", "assembly", "partition"]);

const PanelPartContext = createContext<PanelPart>("all");

export function PanelPartProvider({ part, children }: { part: PanelPart; children: ReactNode }) {
  return <PanelPartContext.Provider value={part}>{children}</PanelPartContext.Provider>;
}

export function usePanelPart() {
  const part = useContext(PanelPartContext);
  return {
    part,
    /** Si la sección del acordeón `id` va en esta pestaña. */
    shows: (id: string) =>
      part === "all" || (part === "procedure" ? PROCEDURE_SECTIONS.has(id) : !PROCEDURE_SECTIONS.has(id)),
    /** El título del panel en esta pestaña. */
    title: part === "procedure" ? "Procedimiento" : "Resultados",
    /** Lo que se abre solo: la primera sección de cada pestaña. */
    defaultOpen: ["dof", "internal"],
  };
}

/**
 * Las tres pestañas de un sistema, fijas arriba al scrollear.
 *
 * **Las tres quedan montadas** (`forceMount` y se esconden): desmontar la que no
 * se ve perdería lo abierto del acordeón y la posición de los pasos, y volver a
 * una pestaña tiene que ser volver a donde se estaba.
 */
export function SystemTabs({
  model,
  results,
  procedure,
}: {
  model: ReactNode;
  results: ReactNode;
  procedure: ReactNode;
}) {
  const [tab, setTab] = useSystemTab();

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        setTab(value as SystemTab);
        // Con la página bajada, la pestaña nueva arrancaría en la mitad: se
        // vuelve al principio de su contenido.
        const bar = document.getElementById("system-tabs");
        if (bar && bar.parentElement!.getBoundingClientRect().top < 0) bar.parentElement!.scrollIntoView();
      }}
      className="flex scroll-mt-0 flex-col gap-6"
    >
      <div id="system-tabs" className="sticky top-0 z-30 -mx-6 border-b bg-background/90 px-6 py-2 backdrop-blur-sm">
        <TabsList className="w-full sm:w-fit">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="flex-1 sm:flex-none sm:px-6">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value="modelo" forceMount className="data-[state=inactive]:hidden">
        {model}
      </TabsContent>
      <TabsContent value="resultados" forceMount className="data-[state=inactive]:hidden">
        <PanelPartProvider part="results">{results}</PanelPartProvider>
      </TabsContent>
      <TabsContent value="procedimiento" forceMount className="data-[state=inactive]:hidden">
        <PanelPartProvider part="procedure">{procedure}</PanelPartProvider>
      </TabsContent>
    </Tabs>
  );
}
