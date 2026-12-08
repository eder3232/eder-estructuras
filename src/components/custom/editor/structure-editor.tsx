"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Circle, Eraser, MousePointer2, PenLine, Trash2, X } from "lucide-react";

import type { SchemaEdit } from "@/components/custom/diagram-2d/schema-diagram";
import type { CanvasInteraction, CanvasPoint } from "@/components/custom/diagram-2d/svg-canvas";
import { computeViewBox, projectPoint, type ViewBox } from "@/components/custom/diagram-2d/viewbox";
import { useSetHighlight } from "@/components/custom/highlight";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import type { GeneratedModel } from "@/lib/editor/generators";
import { hitBar, hitNode, type EditableBar, type EditableNode } from "@/lib/editor/model-edit";
import { niceStep, snapPoint, type ModelPoint, type Snap } from "@/lib/editor/snapping";
import { GenerateDialog, type GeneratorKind } from "./generate-dialog";

export type EditorTool = "select" | "node" | "bar" | "erase";

export type EditorSelection = { kind: "node" | "element"; id: string };

// ── La selección, compartida con las tablas («Editar fila») ──

interface EditorContextValue {
  selection: EditorSelection | null;
  select: (selection: EditorSelection | null) => void;
}

const EditorContext = createContext<EditorContextValue | null>(null);

/** Envuelve el Modelo: el dibujo y las tablas abren el mismo inspector. */
export function EditorProvider({ children }: { children: ReactNode }) {
  const [selection, select] = useState<EditorSelection | null>(null);
  const value = useMemo(() => ({ selection, select }), [selection]);
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

/**
 * Para el botón «Editar» de una fila: abre el inspector de ese nudo o barra.
 * `null` fuera de un editor (en `/armaduras-3d` y `/springs` no hay dibujo que editar).
 */
export function useEditRow(): ((kind: EditorSelection["kind"], id: string) => void) | null {
  const context = useContext(EditorContext);
  if (!context) return null;
  return (kind, id) => context.select({ kind, id });
}

// ── El editor ──

export interface EditorOps {
  /** Agrega un nudo y devuelve su id. */
  addNode: (at: ModelPoint) => string;
  /** `false` si la barra no tiene sentido (repetida o de un nudo a sí mismo). */
  addBar: (fromNodeId: string, toNodeId: string) => boolean;
  moveNode: (id: string, at: ModelPoint) => void;
  /** Borra el nudo **y sus barras**. */
  removeNode: (id: string) => void;
  removeBar: (id: string) => void;
}

interface StructureEditorProps {
  nodes: readonly EditableNode[];
  elements: readonly EditableBar[];
  ops: EditorOps;
  /** Dibuja el esquema del sistema con lo que le pone el editor. */
  schema: (edit: SchemaEdit) => ReactNode;
  /** Los campos del nudo o la barra elegidos. */
  inspector: (selection: EditorSelection) => ReactNode;
  generators?: GeneratorKind[];
  onGenerate?: (model: GeneratedModel) => void;
}

type Gesture =
  | { kind: "drag"; id: string; moved: boolean; from: ModelPoint }
  | { kind: "pick"; selection: EditorSelection }
  | { kind: "node" }
  | { kind: "bar"; start: Snap; from: ModelPoint }
  | { kind: "erase" };

const toModel = (p: CanvasPoint): ModelPoint => ({ x: p.x, z: -p.y });
/** Cuánto se puede errar al tocar: un dedo tapa más que la flecha del mouse. */
const tolerance = (p: CanvasPoint) => (p.pointerType === "mouse" ? 12 : 22) * p.unitsPerPx;
const NO_SELECT = () => {};
const fmt = (v: number) => String(Number(v.toFixed(3)));

const HINTS: Record<EditorTool, string> = {
  select: "Tocá un nudo o una barra para editarlo. Con el mouse, arrastrá un nudo para moverlo.",
  node: "Tocá donde va el nudo: se ajusta a la cuadrícula, a los nudos y al punto medio de las barras.",
  bar: "Tocá el inicio y el final, o arrastrá. Sigue desde el último nudo: tocalo otra vez para terminar.",
  erase: "Tocá un nudo (se lleva sus barras) o una barra.",
};

/**
 * El editor gráfico: dibujar nudos y barras, moverlos, borrarlos y editar sus
 * datos, sobre el esquema de siempre. **Escribe en el mismo store que las
 * tablas**: dibujar y tipear son dos formas de editar las mismas filas.
 */
export function StructureEditor({
  nodes,
  elements,
  ops,
  schema,
  inspector,
  generators,
  onGenerate,
}: StructureEditorProps) {
  const context = useContext(EditorContext);
  const selection = context?.selection ?? null;
  const select = context?.select ?? NO_SELECT;
  const setHighlight = useSetHighlight();
  const isMobile = useIsMobile();

  const [tool, setToolState] = useState<EditorTool>("select");
  /** El inicio de la barra que se está dibujando con dos toques. */
  const [pending, setPending] = useState<Snap | null>(null);
  /** Dónde caería el próximo punto (ya ajustado): el fantasma del dibujo. */
  const [cursor, setCursor] = useState<Snap | null>(null);
  const [target, setTarget] = useState<EditorSelection | null>(null);
  const [frozen, setFrozen] = useState<ViewBox | null>(null);
  /** El inicio de la barra que se arrastra (el gesto vive en un ref; esto es para dibujarla). */
  const [dragStart, setDragStart] = useState<Snap | null>(null);
  const gesture = useRef<Gesture | null>(null);

  const setTool = (next: EditorTool) => {
    setToolState(next);
    setPending(null);
    setCursor(null);
    setTarget(null);
  };

  // El encuadre de siempre (que ya deja margen para las etiquetas, y ahí se
  // dibuja afuera de lo que hay); sin nudos, una zona de 6 × 4 para el primero.
  const fit = useMemo(() => {
    const points = nodes.map(projectPoint);
    if (points.length === 0) points.push({ x: 0, y: 0 }, { x: 6, y: -4 });
    return computeViewBox(points);
  }, [nodes]);
  const viewBox = frozen ?? fit;
  const gridStep = niceStep(Math.max(viewBox.width, viewBox.height), 16);

  const snapAt = (p: CanvasPoint, from?: ModelPoint, ignoreNodeId?: string) =>
    snapPoint(nodes, elements, toModel(p), { tolerance: tolerance(p), gridStep, from, ignoreNodeId });

  const pick = (p: CanvasPoint): EditorSelection | null => {
    const m = toModel(p);
    const node = hitNode(nodes, m, tolerance(p));
    if (node) return { kind: "node", id: node.id };
    const bar = hitBar(nodes, elements, m, tolerance(p) * 0.8);
    return bar ? { kind: "element", id: bar.id } : null;
  };

  /** Una barra entre dos puntos ajustados, creando los nudos que falten. Devuelve el nudo final. */
  const drawBar = (a: Snap, b: Snap): Snap | null => {
    const same = a.nodeId && b.nodeId ? a.nodeId === b.nodeId : a.point.x === b.point.x && a.point.z === b.point.z;
    if (same) return null;
    const from = a.nodeId ?? ops.addNode(a.point);
    const to = b.nodeId ?? ops.addNode(b.point);
    ops.addBar(from, to);
    return { point: b.point, kind: "node", nodeId: to };
  };

  const end = () => {
    gesture.current = null;
    setFrozen(null);
    setDragStart(null);
  };

  const interaction: CanvasInteraction = {
    onDown: (p) => {
      if (tool === "select") {
        const picked = pick(p);
        if (!picked) return false;
        // Mover un nudo es cosa del mouse: con el dedo, el mismo gesto desplaza la página.
        gesture.current =
          picked.kind === "node" && p.pointerType === "mouse"
            ? { kind: "drag", id: picked.id, moved: false, from: toModel(p) }
            : { kind: "pick", selection: picked };
        setFrozen(fit);
        return true;
      }
      setFrozen(fit);
      if (tool === "bar") {
        const start = pending ?? snapAt(p);
        gesture.current = { kind: "bar", start, from: toModel(p) };
        setDragStart(start);
        setCursor(snapAt(p, start.point));
      } else if (tool === "node") {
        gesture.current = { kind: "node" };
        setCursor(snapAt(p));
      } else {
        gesture.current = { kind: "erase" };
        setTarget(pick(p));
      }
      return true;
    },
    onMove: (p) => {
      const g = gesture.current;
      if (!g) return;
      if (g.kind === "drag") {
        const m = toModel(p);
        if (!g.moved && Math.hypot(m.x - g.from.x, m.z - g.from.z) < tolerance(p) / 2) return;
        g.moved = true;
        ops.moveNode(g.id, snapAt(p, undefined, g.id).point);
      } else if (g.kind === "bar") setCursor(snapAt(p, g.start.point));
      else if (g.kind === "node") setCursor(snapAt(p));
      else if (g.kind === "erase") setTarget(pick(p));
    },
    onUp: (p) => {
      const g = gesture.current;
      end();
      if (!g) return;
      if (g.kind === "drag") {
        if (!g.moved) select({ kind: "node", id: g.id });
      } else if (g.kind === "pick") {
        select(g.selection);
      } else if (g.kind === "node") {
        const snap = snapAt(p);
        if (!snap.nodeId) ops.addNode(snap.point);
        if (p.pointerType !== "mouse") setCursor(null);
      } else if (g.kind === "bar") {
        const finish = snapAt(p, g.start.point);
        const m = toModel(p);
        const dragged = Math.hypot(m.x - g.from.x, m.z - g.from.z) > tolerance(p);
        if (pending) setPending(drawBar(pending, finish));
        else if (dragged) drawBar(g.start, finish);
        else setPending(g.start);
        if (p.pointerType !== "mouse") setCursor(null);
      } else {
        const picked = pick(p);
        if (picked?.kind === "node") ops.removeNode(picked.id);
        else if (picked) ops.removeBar(picked.id);
        setTarget(null);
      }
    },
    onHover: (p) => {
      if (!p || tool === "select") {
        setCursor(null);
        setTarget(null);
      } else if (tool === "erase") setTarget(pick(p));
      else setCursor(snapAt(p, tool === "bar" ? pending?.point : undefined));
    },
    onCancel: () => {
      end();
      setCursor(null);
      setTarget(null);
    },
  };

  // Escape suelta la barra a medio dibujar.
  useEffect(() => {
    if (!pending) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPending(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending]);

  // Lo elegido se señala en el dibujo y en las tablas (N3).
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = selection?.kind === "node" ? byId.get(selection.id) : undefined;
  const selectedBar = selection?.kind === "element" ? elements.find((e) => e.id === selection.id) : undefined;
  const selected = selectedNode ?? selectedBar;
  useEffect(() => {
    if (!selection) return;
    if (selection.kind === "node") setHighlight({ nodeIds: [selection.id], elementIds: [] });
    else if (selectedBar)
      setHighlight({ nodeIds: [selectedBar.fromNodeId, selectedBar.toNodeId], elementIds: [selectedBar.id] });
    // Solo al elegir: después la tabla y el dibujo siguen señalando a su manera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);
  // Lo elegido se borró (con la goma, una fila, deshacer): se cierra el inspector.
  useEffect(() => {
    if (selection && !selected) select(null);
  }, [selection, selected, select]);

  const start = dragStart ?? pending;
  const reading =
    tool === "bar" && start && cursor
      ? (() => {
          const dx = cursor.point.x - start.point.x;
          const dz = cursor.point.z - start.point.z;
          return `L = ${fmt(Math.hypot(dx, dz))} · ${fmt((Math.atan2(dz, dx) * 180) / Math.PI)}°`;
        })()
      : null;

  const edit: SchemaEdit = {
    viewBox,
    interaction,
    captureTouch: tool !== "select",
    underlay: () => (tool === "select" ? null : <Grid viewBox={viewBox} step={gridStep} />),
    overlay: (unitSize) => (
      <g data-export-skip className="pointer-events-none">
        {target &&
          (target.kind === "node"
            ? (() => {
                const n = byId.get(target.id);
                if (!n) return null;
                const { x, y } = projectPoint(n);
                return <circle cx={x} cy={y} r={unitSize * 0.7} className="fill-destructive/40 stroke-destructive" vectorEffect="non-scaling-stroke" />;
              })()
            : (() => {
                const bar = elements.find((e) => e.id === target.id);
                const a = bar && byId.get(bar.fromNodeId);
                const b = bar && byId.get(bar.toNodeId);
                if (!a || !b) return null;
                const [pa, pb] = [projectPoint(a), projectPoint(b)];
                return <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className="stroke-destructive" strokeWidth={5} vectorEffect="non-scaling-stroke" />;
              })())}
        {tool === "bar" && start && cursor && (
          <line
            x1={start.point.x}
            y1={-start.point.z}
            x2={cursor.point.x}
            y2={-cursor.point.z}
            className="stroke-violet-500"
            strokeWidth={2}
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {start && tool === "bar" && (
          <circle cx={start.point.x} cy={-start.point.z} r={unitSize * 0.55} className="fill-none stroke-violet-500" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        )}
        {cursor && (tool === "node" || tool === "bar") && (
          <>
            <circle
              cx={cursor.point.x}
              cy={-cursor.point.z}
              r={unitSize * (cursor.kind === "node" ? 0.6 : 0.35)}
              className={cursor.kind === "node" ? "fill-none stroke-violet-500" : "fill-violet-500/70"}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={cursor.point.x + unitSize * 0.8}
              y={-cursor.point.z + unitSize * 1.6}
              fontSize={unitSize * 0.9}
              className="fill-violet-600 dark:fill-violet-300"
              paintOrder="stroke"
              stroke="var(--background)"
              strokeWidth={unitSize * 0.25}
            >
              {reading ?? `(${fmt(cursor.point.x)}, ${fmt(cursor.point.z)})`}
            </text>
          </>
        )}
      </g>
    ),
  };

  const title = selectedNode ? `Nudo ${selectedNode.name}` : selectedBar ? `Barra ${selectedBar.name}` : "";
  const remove = () => {
    if (!selection) return;
    if (selection.kind === "node") ops.removeNode(selection.id);
    else ops.removeBar(selection.id);
    select(null);
  };
  const body = selection && selected ? inspector(selection) : null;
  const deleteButton = (
    <Button variant="outline" size="sm" onClick={remove} className="text-destructive">
      <Trash2 />
      Borrar {selection?.kind === "node" ? "el nudo" : "la barra"}
    </Button>
  );

  return (
    <div className="flex w-full max-w-[500px] flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={tool}
          onValueChange={(value) => value && setTool(value as EditorTool)}
          aria-label="Herramienta de dibujo"
        >
          <ToggleGroupItem value="select" title="Elegir y mover">
            <MousePointer2 />
            <span className="max-sm:sr-only">Elegir</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="node" title="Agregar nudos">
            <Circle />
            <span className="max-sm:sr-only">Nudo</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="bar" title="Dibujar barras">
            <PenLine />
            <span className="max-sm:sr-only">Barra</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="erase" title="Borrar">
            <Eraser />
            <span className="max-sm:sr-only">Borrar</span>
          </ToggleGroupItem>
        </ToggleGroup>
        {generators && onGenerate && <GenerateDialog kinds={generators} onGenerate={onGenerate} />}
      </div>
      <p className="min-h-8 text-xs text-muted-foreground">
        {reading ? <span className="font-mono text-violet-600 dark:text-violet-300">{reading}</span> : HINTS[tool]}
        {tool !== "select" && !reading && <> Cuadrícula: {fmt(gridStep)}.</>}
      </p>

      <SchemaSlot render={schema} edit={edit} />

      {/* El inspector: debajo del dibujo en la PC, en un panel que sube desde abajo en el celular. */}
      {isMobile ? (
        <Drawer open={Boolean(body)} onOpenChange={(open) => !open && select(null)}>
          <DrawerContent>
            <DrawerHeader className="text-left">
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>Lo que cambies acá cambia también en la tabla.</DrawerDescription>
            </DrawerHeader>
            <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6">
              {body}
              {deleteButton}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        body && (
          <section className="flex flex-col gap-3 rounded-md border bg-card p-3" aria-label={title}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{title}</h3>
              <Button variant="ghost" size="icon-sm" onClick={() => select(null)} title="Cerrar">
                <X />
                <span className="sr-only">Cerrar</span>
              </Button>
            </div>
            {body}
            <div>{deleteButton}</div>
          </section>
        )
      )}
    </div>
  );
}

/**
 * El esquema del sistema, como componente: los gestos de `edit` leen el estado
 * del arrastre (un ref) cuando ocurren, no al dibujar.
 */
function SchemaSlot({ render, edit }: { render: (edit: SchemaEdit) => ReactNode; edit: SchemaEdit }) {
  return render(edit);
}

/** La cuadrícula del ajuste, solo mientras se dibuja. */
function Grid({ viewBox, step }: { viewBox: ViewBox; step: number }) {
  const lines: ReactNode[] = [];
  const x0 = Math.ceil(viewBox.minX / step);
  const x1 = Math.floor((viewBox.minX + viewBox.width) / step);
  const y0 = Math.ceil(viewBox.minY / step);
  const y1 = Math.floor((viewBox.minY + viewBox.height) / step);
  if (x1 - x0 > 200 || y1 - y0 > 200) return null;
  for (let i = x0; i <= x1; i++) {
    lines.push(
      <line key={`x${i}`} vectorEffect="non-scaling-stroke" x1={i * step} y1={viewBox.minY} x2={i * step} y2={viewBox.minY + viewBox.height} className={i === 0 ? "stroke-muted-foreground/40" : undefined} />,
    );
  }
  for (let j = y0; j <= y1; j++) {
    lines.push(
      <line key={`y${j}`} vectorEffect="non-scaling-stroke" x1={viewBox.minX} y1={j * step} x2={viewBox.minX + viewBox.width} y2={j * step} className={j === 0 ? "stroke-muted-foreground/40" : undefined} />,
    );
  }
  return (
    <g data-export-skip className="pointer-events-none stroke-muted-foreground/15" strokeWidth={1}>
      {lines.map((line) => line)}
    </g>
  );
}
