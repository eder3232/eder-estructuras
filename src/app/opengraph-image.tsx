import { ImageResponse } from "next/og";

import { siteConfig } from "@/lib/site-config";

// Export estático: la imagen se dibuja una vez, al compilar, y sale como PNG.
export const dynamic = "force-static";
export const alt = `${siteConfig.name}: el método matricial de rigideces, paso a paso`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Una armadura Pratt chica: lo que la app hace, dicho con un dibujo y no con un logo. */
const NODES: [number, number][] = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0],
  [1, 1], [2, 1], [3, 1],
];
const BARS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [5, 6], [6, 7],
  [0, 5], [7, 4],
  [1, 5], [2, 6], [3, 7],
  [5, 2], [7, 2],
];

export default function OpenGraphImage() {
  const scale = 120;
  const pad = 40;
  const x = (n: number) => pad + NODES[n][0] * scale;
  const y = (n: number) => pad + (1 - NODES[n][1]) * scale;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0b0f0c",
          color: "#f4f6f4",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2 }}>{siteConfig.name}</div>
          <div style={{ fontSize: 34, color: "#a3b3a8", maxWidth: 900 }}>
            El método matricial de rigideces, paso a paso: armaduras, pórticos y sismo E.030.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <svg width={4 * scale + 2 * pad} height={scale + 2 * pad}>
            {BARS.map(([a, b], i) => (
              <line key={i} x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} stroke="#d1d9d3" strokeWidth={5} />
            ))}
            {NODES.map((_, n) => (
              <circle key={n} cx={x(n)} cy={y(n)} r={10} fill="#22c55e" />
            ))}
            <polygon points={`${x(0)},${y(0) + 12} ${x(0) - 22},${y(0) + 44} ${x(0) + 22},${y(0) + 44}`} fill="#22c55e" />
            <polygon points={`${x(4)},${y(4) + 12} ${x(4) - 22},${y(4) + 44} ${x(4) + 22},${y(4) + 44}`} fill="#22c55e" />
          </svg>
        </div>
      </div>
    ),
    size,
  );
}
