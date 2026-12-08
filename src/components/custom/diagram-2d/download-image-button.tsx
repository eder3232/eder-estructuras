"use client";

import type { RefObject } from "react";
import { ImageDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { downloadSvg } from "./svg-export";

/**
 * «Descargar imagen» de un dibujo, en SVG (para editar o imprimir a cualquier
 * tamaño) o PNG (para pegar en un informe). Sale tal como se ve: mismo tema y
 * mismo encuadre.
 *
 * Va en la esquina del lienzo, chico y casi transparente, para no tapar el
 * dibujo; se enciende al pasar por el lienzo (`group` en el contenedor).
 */
export function DownloadImageButton({
  svgRef,
  name,
  className,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  /** Nombre del archivo, sin extensión. */
  name: string;
  className?: string;
}) {
  const download = (format: "svg" | "png") => {
    if (svgRef.current) void downloadSvg(svgRef.current, name, format);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          title="Descargar imagen"
          className={cn(
            "absolute top-1 right-1 z-10 bg-background/70 opacity-60 backdrop-blur-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
            className,
          )}
        >
          <ImageDown />
          <span className="sr-only">Descargar imagen</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => download("png")}>Imagen PNG</DropdownMenuItem>
        <DropdownMenuItem onClick={() => download("svg")}>Vectorial SVG</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
