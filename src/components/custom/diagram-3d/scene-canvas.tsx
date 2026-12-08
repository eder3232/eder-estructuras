"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { PerspectiveCamera } from "three";

import { Button } from "@/components/ui/button";
import { computeBounds, computeUnitSize, type Bounds3D } from "./bounds";
import { useDiagramColors } from "./theme-colors";
import type { Point3 } from "./types";

type OrbitControlsRef = React.ComponentRef<typeof OrbitControls>;

/** Dirección de la vista inicial: desde +x, −y y arriba — la isométrica de siempre. */
const VIEW_DIRECTION: Point3 = [0.85, -1, 0.6];

/**
 * Las vistas de siempre del pizarrón: la isométrica, la planta (desde arriba) y
 * las dos elevaciones. La planta va apenas inclinada hacia −y: mirando justo a
 * lo largo de `up` (z), OrbitControls no sabe hacia dónde queda «arriba».
 */
const VIEWS: { id: string; label: string; direction: Point3 }[] = [
  { id: "3d", label: "3D", direction: VIEW_DIRECTION },
  { id: "planta", label: "Planta", direction: [0, -0.001, 1] },
  { id: "xz", label: "Frente", direction: [0, -1, 0] },
  { id: "yz", label: "Lado", direction: [1, 0, 0] },
];

function cameraPositionFor(bounds: Bounds3D, direction: Point3 = VIEW_DIRECTION): Point3 {
  const norm = Math.hypot(...direction);
  const distance = bounds.radius * 3.2;
  return [
    bounds.center[0] + (direction[0] / norm) * distance,
    bounds.center[1] + (direction[1] / norm) * distance,
    bounds.center[2] + (direction[2] / norm) * distance,
  ];
}

interface SceneCanvasProps {
  /** Todos los puntos que la vista tiene que abarcar (nudos, y en la deformada también los desplazados). */
  points: Point3[];
  children: ReactNode;
  className?: string;
  /**
   * Cuándo empieza y termina un arrastre de la cámara. Lo usa el resaltado
   * (N3): al rotar, el mouse pasa por encima de barras y nudos sin querer
   * señalarlos, y sin esto las filas de las tablas parpadearían durante todo
   * el giro.
   */
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
}

/**
 * Contenedor de escena: cámara, luces, piso de referencia y órbita con el
 * mouse. Es el equivalente 3D de `svg-canvas.tsx`, y como aquel no sabe nada
 * de qué es un elemento estructural — solo recibe los puntos a encuadrar.
 *
 * La cámara se encuadra **una sola vez**, al montar: reencuadrar en cada cambio
 * de datos movería la vista mientras el usuario edita una tabla. El botón
 * El botón «3D» (o cualquier vista) recupera el encuadre cuando hizo falta.
 */
export function SceneCanvas({ points, children, className, onInteractionStart, onInteractionEnd }: SceneCanvasProps) {
  const bounds = useMemo(() => computeBounds(points), [points]);
  const unitSize = computeUnitSize(bounds);
  const colors = useDiagramColors();

  const controlsRef = useRef<OrbitControlsRef>(null);
  const cameraRef = useRef<PerspectiveCamera | null>(null);

  // El encuadre inicial se congela al montar (estado inicial perezoso, no un
  // ref: esto sí se lee en render). `bounds` sigue vivo para los botones de vista, que
  // usa siempre los datos actuales.
  const [initialFraming] = useState(() => ({
    position: cameraPositionFor(bounds),
    target: bounds.center,
  }));

  const [view, setView] = useState("3d");
  const recenter = useCallback((viewId: string = "3d") => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const direction = VIEWS.find((v) => v.id === viewId)?.direction ?? VIEW_DIRECTION;
    camera.position.set(...cameraPositionFor(bounds, direction));
    controls.target.set(bounds.center[0], bounds.center[1], bounds.center[2]);
    controls.update();
  }, [bounds]);

  const gridSize = Math.max(bounds.extent * 2.5, 1);
  const groundZ = bounds.min[2];

  return (
    <div className={className ?? "relative h-[28rem] w-full overflow-hidden rounded-lg border bg-muted/20"}>
      <Canvas
        camera={{
          position: initialFraming.position,
          // z arriba: las coordenadas estructurales entran a la escena sin remapear ejes.
          up: [0, 0, 1],
          fov: 45,
          near: bounds.radius / 100,
          far: bounds.radius * 100,
        }}
        onCreated={({ camera }) => {
          cameraRef.current = camera as PerspectiveCamera;
          camera.lookAt(initialFraming.target[0], initialFraming.target[1], initialFraming.target[2]);
        }}
      >
        <ambientLight intensity={1.4} />
        <directionalLight position={initialFraming.position} intensity={2} />

        {/* Piso de referencia en el plano xy, a la altura del nudo más bajo. */}
        <gridHelper
          args={[gridSize, 12, colors.mutedForeground, colors.border]}
          rotation={[Math.PI / 2, 0, 0]}
          position={[bounds.center[0], bounds.center[1], groundZ]}
        />

        <AxesTriad origin={[bounds.min[0], bounds.min[1], groundZ]} length={unitSize * 10} />

        {children}

        <OrbitControls
          ref={controlsRef}
          target={initialFraming.target}
          makeDefault
          enableDamping
          onStart={onInteractionStart}
          onEnd={onInteractionEnd}
        />
      </Canvas>

      <div className="absolute right-2 top-2 flex flex-wrap justify-end gap-1">
        {VIEWS.map((v) => (
          <Button
            key={v.id}
            size="sm"
            variant={view === v.id ? "default" : "outline"}
            className="h-7 px-2 text-xs"
            onClick={() => {
              setView(v.id);
              recenter(v.id);
            }}
          >
            {v.label}
          </Button>
        ))}
      </div>
      <p className="absolute bottom-2 left-2 text-xs text-muted-foreground">
        Arrastrá para rotar · rueda para acercar · click derecho para desplazar
      </p>
    </div>
  );
}

/**
 * Terna de ejes con etiqueta. En 3D no alcanza con que el dibujo esté a escala:
 * sin una referencia de orientación no se sabe hacia dónde mira la figura
 * después de rotarla.
 */
function AxesTriad({ origin, length }: { origin: Point3; length: number }) {
  const axes: { axis: string; direction: Point3; color: string }[] = [
    { axis: "x", direction: [1, 0, 0], color: "#ef4444" },
    { axis: "y", direction: [0, 1, 0], color: "#22c55e" },
    { axis: "z", direction: [0, 0, 1], color: "#3b82f6" },
  ];

  return (
    <group position={origin}>
      {axes.map(({ axis, direction, color }) => (
        <group key={axis}>
          <mesh
            position={[
              (direction[0] * length) / 2,
              (direction[1] * length) / 2,
              (direction[2] * length) / 2,
            ]}
            rotation={axis === "x" ? [0, 0, -Math.PI / 2] : axis === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0]}
          >
            <cylinderGeometry args={[length * 0.02, length * 0.02, length, 8]} />
            <meshBasicMaterial color={color} />
          </mesh>
          <Html
            position={[direction[0] * length * 1.15, direction[1] * length * 1.15, direction[2] * length * 1.15]}
            center
            style={{ pointerEvents: "none" }}
          >
            <span className="text-[10px] font-medium" style={{ color }}>
              {axis}
            </span>
          </Html>
        </group>
      ))}
    </group>
  );
}
