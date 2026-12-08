"use client";

import { useMemo, useRef, useState } from "react";
import { Html, Line } from "@react-three/drei";
import { Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useDecimals } from "../decimals-scope";
import { computeBounds, computeUnitSize } from "./bounds";
import { ForceArrow3D, NodeForceLabel } from "./force-arrow-3d";
import { SceneCanvas } from "./scene-canvas";
import { useDiagramColors } from "./theme-colors";
import type { Diagram3DAxis, Diagram3DElement, Diagram3DForce, Diagram3DNode, Point3 } from "./types";

interface DeformedSceneProps {
  nodes: Diagram3DNode[];
  elements: Diagram3DElement[];
  /** [dx, dy, dz] por nudo, en unidades del modelo (sin escalar todavía). */
  displacements: Map<string, Point3>;
  reactions: Diagram3DForce[];
  /** Fuerza interna por elemento (positivo = tracción), para el color de cada barra. */
  elementForceValue: Map<string, number>;
}

const ZERO_THRESHOLD = 1e-6;
const TENSION_GREEN = 0x10b981;

export function DeformedScene({
  nodes,
  elements,
  displacements,
  reactions,
  elementForceValue,
}: DeformedSceneProps) {
  const [scaleFactor, setScaleFactor] = useState(50);
  const [showValues, setShowValues] = useState(false);
  const animation = useRef<number | null>(null);
  const colors = useDiagramColors();
  const decimals = useDecimals();

  /** Lleva la deformación de 0 al factor actual, como la deformada 2D (ver `deformed-diagram.tsx`). */
  function play() {
    const target = scaleFactor || 50;
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setScaleFactor(target);
      return;
    }
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setScaleFactor(Number((target * (1 - (1 - t) ** 3)).toFixed(2)));
      animation.current = t < 1 ? requestAnimationFrame(frame) : null;
    };
    setScaleFactor(0);
    animation.current = requestAnimationFrame(frame);
  }

  const displacedById = useMemo(() => {
    return new Map<string, Point3>(
      nodes.map((n) => {
        const [dx, dy, dz] = displacements.get(n.id) ?? [0, 0, 0];
        return [n.id, [n.x + dx * scaleFactor, n.y + dy * scaleFactor, n.z + dz * scaleFactor] as Point3];
      }),
    );
  }, [nodes, displacements, scaleFactor]);

  const points: Point3[] = useMemo(
    () => [...nodes.map((n) => [n.x, n.y, n.z] as Point3), ...displacedById.values()],
    [nodes, displacedById],
  );

  if (nodes.length === 0) return null;

  const nodesById = new Map(nodes.map((n) => [n.id, n]));

  const reactionsByNode = new Map<string, { nodeId: string; origin: Point3; components: { axis: Diagram3DAxis; value: number }[] }>();
  for (const reaction of reactions) {
    const group = reactionsByNode.get(reaction.nodeId) ?? {
      nodeId: reaction.nodeId,
      origin: [reaction.x, reaction.y, reaction.z] as Point3,
      components: [],
    };
    group.components.push({ axis: reaction.axis, value: reaction.value });
    reactionsByNode.set(reaction.nodeId, group);
  }

  const unitSize = computeUnitSize(computeBounds(points));

  /** Mismo criterio que en 2D: el color dice tracción/compresión, no magnitud. */
  const barColor = (force: number | undefined) => {
    if (force === undefined || Math.abs(force) < ZERO_THRESHOLD) return colors.mutedForeground;
    return force > 0 ? TENSION_GREEN : colors.destructive;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="outline"
            className="size-7"
            onClick={play}
            aria-label="Animar la deformación desde cero"
            title="Animar la deformación desde cero"
          >
            <Play className="size-3.5" />
          </Button>
          <span className="tabular-nums">Factor de escala: {scaleFactor}</span>
          <Slider
            value={[scaleFactor]}
            onValueChange={(value) => setScaleFactor(value[0])}
            min={0}
            max={500}
            step={10}
            className="w-40 sm:w-64"
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch id="deformed-3d-values" checked={showValues} onCheckedChange={setShowValues} />
          <Label htmlFor="deformed-3d-values">Fuerza axial en cada barra</Label>
        </div>
      </div>

      <SceneCanvas points={points}>
        {elements.map((element) => {
          const from = nodesById.get(element.fromNodeId);
          const to = nodesById.get(element.toNodeId);
          if (!from || !to) return null;
          return (
            <Line
              key={`${element.id}-original`}
              points={[
                [from.x, from.y, from.z],
                [to.x, to.y, to.z],
              ]}
              color={colors.mutedForeground}
              lineWidth={1}
              dashed
              dashSize={unitSize}
              gapSize={unitSize * 0.8}
            />
          );
        })}

        {elements.map((element) => {
          const from = displacedById.get(element.fromNodeId);
          const to = displacedById.get(element.toNodeId);
          if (!from || !to) return null;
          return (
            <Line
              key={element.id}
              points={[from, to]}
              color={barColor(elementForceValue.get(element.id))}
              lineWidth={3}
            />
          );
        })}

        {showValues &&
          elements.map((element) => {
            const from = displacedById.get(element.fromNodeId);
            const to = displacedById.get(element.toNodeId);
            const force = elementForceValue.get(element.id);
            if (!from || !to || force === undefined) return null;
            const zero = Math.abs(force) < ZERO_THRESHOLD;
            return (
              <Html
                key={`${element.id}-value`}
                position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]}
                center
                style={{ pointerEvents: "none" }}
              >
                <span
                  className={
                    "whitespace-nowrap rounded bg-background/85 px-1 text-[10px] font-medium tabular-nums " +
                    (zero ? "text-muted-foreground" : force > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive")
                  }
                >
                  {element.name} {zero ? "0" : force.toFixed(decimals)}
                </span>
              </Html>
            );
          })}

        {[...displacedById.entries()].map(([nodeId, position]) => (
          <mesh key={nodeId} position={position}>
            <sphereGeometry args={[unitSize * 0.4, 16, 16]} />
            <meshStandardMaterial color={colors.primary} />
          </mesh>
        ))}

        {reactions.map((reaction, i) => (
          <ForceArrow3D
            key={`${reaction.nodeId}-${reaction.axis}-${i}`}
            origin={[reaction.x, reaction.y, reaction.z]}
            axis={reaction.axis}
            value={reaction.value}
            unitSize={unitSize}
            variant="reaction"
            color={colors.warning}
            label={false}
          />
        ))}

        {[...reactionsByNode.values()].map((group) => (
          <NodeForceLabel
            key={group.nodeId}
            origin={group.origin}
            components={group.components}
            symbol="R"
            unitSize={unitSize}
            color={colors.warning}
          />
        ))}
      </SceneCanvas>

      <p className="text-xs text-muted-foreground">
        Línea punteada: forma original. Línea sólida: forma desplazada (escalada). Verde = tracción, rojo =
        compresión. Flechas: reacciones en los apoyos, dibujadas sobre la posición original del nudo.
      </p>
    </div>
  );
}
