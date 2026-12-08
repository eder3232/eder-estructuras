"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize, Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DownloadImageButton } from "./download-image-button";
import { viewBoxAttr, type ViewBox } from "./viewbox";

interface SvgCanvasProps {
  /** El encuadre que muestra todo: es la vista «ajustada». */
  viewBox: ViewBox;
  children: ReactNode;
  className?: string;
  /** Nombre del archivo de «Descargar imagen», sin extensión. */
  downloadName?: string;
  /**
   * Para leer el dibujo en un punto: con el mouse, al pasar (`hover`, y `null`
   * al salir); con el dedo o un click, al tocar (`tap`). El punto va en
   * coordenadas del dibujo. Un arrastre o un pellizco no es un toque.
   */
  onProbe?: (point: { x: number; y: number } | null, how: "hover" | "tap") => void;
  /**
   * Una herramienta que toma los gestos de un dedo (el editor gráfico): si
   * `onDown` devuelve `true`, ese gesto es suyo y no desplaza la vista. El
   * pellizco sigue siendo del lienzo.
   */
  interaction?: CanvasInteraction;
  /** Los gestos de un dedo son del dibujo y no mueven la página (una herramienta de dibujo activa). */
  captureTouch?: boolean;
}

/** Un punto en coordenadas del dibujo, y cuántas unidades del dibujo mide un píxel (para tolerancias). */
export interface CanvasPoint {
  x: number;
  y: number;
  unitsPerPx: number;
  /** Con el dedo hace falta más tolerancia que con el mouse. */
  pointerType: string;
}

export interface CanvasInteraction {
  onDown?: (p: CanvasPoint) => boolean;
  onMove?: (p: CanvasPoint) => void;
  onUp?: (p: CanvasPoint) => void;
  /** Solo el mouse, sin botones apretados; `null` al salir. */
  onHover?: (p: CanvasPoint | null) => void;
  /** El gesto se cortó (empezó un pellizco). */
  onCancel?: () => void;
}

/**
 * El acercamiento, **relativo al encuadre ajustado**: cuánto se acercó (`k`) y
 * dónde está el centro, como fracción del ancho y del alto del encuadre.
 *
 * Relativo y no un `viewBox` absoluto porque el encuadre cambia solo —la
 * deformada se anima y su encuadre crece con la amplitud—: así la vista sigue al
 * dibujo en vez de quedarse mirando un pedazo de plano vacío, y no hace falta
 * ningún efecto que la «resetee».
 */
export interface Zoom {
  k: number;
  u: number;
  v: number;
}

const MIN_K = 1;
const MAX_K = 40;

/** El `viewBox` que se muestra con un acercamiento dado. */
export function zoomedBox(fit: ViewBox, zoom: Zoom | null): ViewBox {
  if (!zoom) return fit;
  const width = fit.width / zoom.k;
  const height = fit.height / zoom.k;
  return {
    minX: fit.minX + zoom.u * fit.width - width / 2,
    minY: fit.minY + zoom.v * fit.height - height / 2,
    width,
    height,
  };
}

/**
 * Acercar `factor` veces dejando quieto el punto `at` del dibujo (o el centro).
 * Volver a `k = 1` es volver al encuadre ajustado: `null`.
 */
export function zoomAround(
  fit: ViewBox,
  current: Zoom | null,
  factor: number,
  at?: { x: number; y: number },
): Zoom | null {
  const now = current ?? { k: 1, u: 0.5, v: 0.5 };
  const k = Math.min(MAX_K, Math.max(MIN_K, now.k * factor));
  if (k === MIN_K) return null;
  const shown = zoomedBox(fit, now);
  const center = { x: shown.minX + shown.width / 2, y: shown.minY + shown.height / 2 };
  const anchor = at ?? center;
  const ratio = now.k / k;
  const cx = anchor.x + (center.x - anchor.x) * ratio;
  const cy = anchor.y + (center.y - anchor.y) * ratio;
  return { k, u: (cx - fit.minX) / fit.width, v: (cy - fit.minY) / fit.height };
}

/**
 * El lienzo de todos los dibujos 2D: se adapta al ancho, y se acerca y se
 * desplaza.
 *
 * - **Pellizcar** (dos dedos) acerca y aleja; **arrastrar** desplaza, pero solo
 *   cuando ya está acercado: en el encuadre ajustado un dedo tiene que seguir
 *   moviendo la página, que es larga y el dibujo ocupa media pantalla del
 *   celular.
 * - En la PC, **Ctrl + rueda** (y el pellizco del trackpad, que el navegador
 *   manda como Ctrl + rueda). La rueda sola sigue bajando la página:
 *   secuestrarla deja al que scrollea atrapado sobre el dibujo.
 * - Los botones `+`, `−` y «Ajustar» hacen lo mismo sin gestos.
 *
 * Todo se agranda junto con el acercamiento, también los textos: en un celular
 * el dibujo ajustado tiene los rótulos chicos, y acercar es justamente para
 * leerlos.
 */
export function SvgCanvas({
  viewBox,
  children,
  className,
  downloadName = "diagrama",
  onProbe,
  interaction,
  captureTouch = false,
}: SvgCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const box = zoomedBox(viewBox, zoom);

  // Lo que leen los manejadores nativos sin volver a suscribirse en cada render.
  const latest = useRef({ viewBox, zoom });
  useEffect(() => {
    latest.current = { viewBox, zoom };
  });

  const zoomBy = (factor: number, at?: { x: number; y: number }) =>
    setZoom(zoomAround(latest.current.viewBox, latest.current.zoom, factor, at));

  // La rueda va con un oyente nativo: el de React es pasivo y no deja frenar el scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const at = toUser(svg, event.clientX, event.clientY);
      setZoom(zoomAround(latest.current.viewBox, latest.current.zoom, Math.exp(-event.deltaY * 0.01), at));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number } | null>(null);
  /** Si el gesto movió el dibujo: entonces no fue un toque, y el `click` que sigue no cuenta. */
  const moved = useRef(false);

  /** El gesto de un dedo lo tomó la herramienta: no desplaza la vista. */
  const toolGesture = useRef(false);
  const at = (event: { clientX: number; clientY: number; pointerType: string }): CanvasPoint | null => {
    const svg = svgRef.current;
    const p = svg && toUser(svg, event.clientX, event.clientY);
    const ctm = svg?.getScreenCTM();
    return p && ctm ? { ...p, unitsPerPx: 1 / ctm.a, pointerType: event.pointerType } : null;
  };

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      moved.current = false;
      const p = at(event);
      toolGesture.current = Boolean(p && interaction?.onDown?.(p));
      if (toolGesture.current) svgRef.current?.setPointerCapture(event.pointerId);
    }
    if (pointers.current.size === 2) {
      if (toolGesture.current) interaction?.onCancel?.();
      toolGesture.current = false;
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y) };
    }
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const last = pointers.current.get(event.pointerId);
    const svg = svgRef.current;
    if (svg && onProbe && event.pointerType === "mouse" && !last) onProbe(toUser(svg, event.clientX, event.clientY) ?? null, "hover");
    if (!last && event.pointerType === "mouse") interaction?.onHover?.(at(event));
    if (!last || !svg) return;
    if (toolGesture.current && pointers.current.size === 1) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const p = at(event);
      if (p) interaction?.onMove?.(p);
      return;
    }
    const now = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, now);

    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.distance > 0) zoomBy(distance / pinch.current.distance, toUser(svg, (a.x + b.x) / 2, (a.y + b.y) / 2));
      pinch.current = { distance };
      moved.current = true;
      return;
    }

    // Un dedo o el mouse: desplaza, solo si está acercado.
    const current = latest.current.zoom;
    const ctm = svg.getScreenCTM();
    if (!current || !ctm || (now.x === last.x && now.y === last.y)) return;
    if (!moved.current) svg.setPointerCapture(event.pointerId);
    moved.current = true;
    const fit = latest.current.viewBox;
    const dx = (now.x - last.x) / ctm.a;
    const dy = (now.y - last.y) / ctm.d;
    setZoom({ ...current, u: current.u - dx / fit.width, v: current.v - dy / fit.height });
  };

  const onPointerEnd = (event: React.PointerEvent<SVGSVGElement>) => {
    if (toolGesture.current && pointers.current.size === 1 && pointers.current.has(event.pointerId)) {
      toolGesture.current = false;
      const p = at(event);
      if (event.type === "pointercancel") interaction?.onCancel?.();
      else if (p) interaction?.onUp?.(p);
    }
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  return (
    <div
      className={cn(
        "@container group relative aspect-square w-full max-w-[500px] overflow-hidden rounded-md border bg-muted/20",
        className,
      )}
    >
      <svg
        ref={svgRef}
        viewBox={viewBoxAttr(box)}
        className={cn(
          "h-full w-full select-none",
          // Acercado, un dedo desplaza el dibujo; ajustado, mueve la página.
          captureTouch ? "touch-none" : zoom ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y",
        )}
        preserveAspectRatio="xMidYMid meet"
        data-zoomed={zoom ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") interaction?.onHover?.(null);
          if (onProbe && event.pointerType === "mouse") onProbe(null, "hover");
        }}
        onClick={(event) => {
          if (onProbe && svgRef.current) onProbe(toUser(svgRef.current, event.clientX, event.clientY) ?? null, "tap");
        }}
        // Un arrastre no es un toque: que no le llegue el `click` al nudo de abajo.
        onClickCapture={(event) => {
          if (moved.current) {
            event.stopPropagation();
            moved.current = false;
          }
        }}
      >
        {children}
      </svg>
      {/* Escondidos en los lienzos chicos (el de la sección de K): ahí alcanzan los gestos. */}
      <div className="absolute top-1 left-1 z-10 hidden flex-col gap-1 @[15rem]:flex">
        <CanvasButton title="Acercar" onClick={() => zoomBy(1.5)}>
          <Plus />
        </CanvasButton>
        <CanvasButton title="Alejar" onClick={() => zoomBy(1 / 1.5)} disabled={!zoom}>
          <Minus />
        </CanvasButton>
        <CanvasButton title="Ajustar a la vista" onClick={() => setZoom(null)} disabled={!zoom}>
          <Maximize />
        </CanvasButton>
      </div>
      <DownloadImageButton svgRef={svgRef} name={downloadName} />
    </div>
  );
}

/** Un punto de la pantalla en coordenadas del dibujo. */
function toUser(svg: SVGSVGElement, clientX: number, clientY: number) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return undefined;
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

function CanvasButton({
  title,
  onClick,
  disabled,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="bg-background/70 opacity-60 backdrop-blur-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 disabled:opacity-30"
    >
      {children}
      <span className="sr-only">{title}</span>
    </Button>
  );
}
