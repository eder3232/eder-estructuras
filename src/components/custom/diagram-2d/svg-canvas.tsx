"use client";

import { useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { DownloadImageButton } from "./download-image-button";
import { viewBoxAttr, type ViewBox } from "./viewbox";

interface SvgCanvasProps {
  viewBox: ViewBox;
  children: ReactNode;
  className?: string;
  /** Nombre del archivo de «Descargar imagen», sin extensión. */
  downloadName?: string;
}

export function SvgCanvas({ viewBox, children, className, downloadName = "diagrama" }: SvgCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  return (
    <div className={cn("group relative h-80 w-80 rounded-md border bg-muted/20 md:h-[500px] md:w-[500px]", className)}>
      <svg ref={svgRef} viewBox={viewBoxAttr(viewBox)} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        {children}
      </svg>
      <DownloadImageButton svgRef={svgRef} name={downloadName} />
    </div>
  );
}
