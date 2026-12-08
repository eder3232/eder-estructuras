/**
 * Un SVG de la pantalla convertido en archivo: lo usan el Excel (el esquema
 * como PNG, `schema-png.tsx`) y el botón «Descargar imagen» de cada lienzo.
 *
 * El problema de fondo es el mismo en los dos: **un SVG fuera de la página no
 * ve las hojas de estilo**, así que cada `fill-foreground` tiene que viajar como
 * el color que resolvió, y la tipografía web no carga (se pide una
 * monoespaciada del sistema, que es lo más parecido a la de la app).
 */

/** Lo que el SVG toma de las clases de Tailwind y hay que pasar a la línea. */
const INLINED = [
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linejoin",
  "stroke-linecap",
  "stroke-dasharray",
  "paint-order",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "font-weight",
  "font-size",
] as const;

/**
 * Una copia autosuficiente de `svg`, con los estilos computados en `view` (la
 * ventana donde vive: la página o el iframe del Excel) y un fondo opaco.
 */
export function standaloneSvg(
  svg: SVGSVGElement,
  view: Window,
  { background, width }: { background: string; width: number },
): { clone: SVGSVGElement; width: number; height: number } {
  const clone = svg.cloneNode(true) as SVGSVGElement;

  const originals = [svg, ...svg.querySelectorAll("*")];
  const copies = [clone, ...clone.querySelectorAll("*")];
  originals.forEach((original, i) => {
    const computed = view.getComputedStyle(original);
    const target = copies[i] as SVGElement;
    target.removeAttribute("class");
    for (const property of INLINED) target.style.setProperty(property, computed.getPropertyValue(property));
    // Por nombre y no con `instanceof`: los elementos pueden ser de un iframe,
    // y `SVGTextElement` de esta ventana no es el mismo constructor.
    if (original.tagName === "text") target.style.setProperty("font-family", "Consolas, ui-monospace, monospace");
  });
  // Lo que es solo de la pantalla (zonas para tocar, controles) no va al archivo.
  clone.querySelectorAll("[data-export-skip]").forEach((node) => node.remove());

  const [x, y, w, h] = svg.getAttribute("viewBox")!.split(/\s+/).map(Number);
  const rect = svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "rect");
  Object.entries({ x, y, width: w, height: h, fill: background }).forEach(([k, v]) => rect.setAttribute(k, String(v)));
  clone.insertBefore(rect, clone.firstChild);

  const height = Math.round((width * h) / w);
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  return { clone, width, height };
}

export function svgText(clone: SVGSVGElement): string {
  return new XMLSerializer().serializeToString(clone);
}

/** El SVG rasterizado a `scale`× para que se vea nítido. */
export async function svgToPngDataUrl(clone: SVGSVGElement, width: number, height: number, scale = 2): Promise<string> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText(clone))}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

/** Dispara la descarga de un archivo armado en el navegador. */
export function downloadUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Descarga el SVG tal como se ve (mismo tema, mismo encuadre), como SVG o PNG.
 * El fondo es el del lienzo, para que en oscuro el texto claro se lea.
 */
export async function downloadSvg(svg: SVGSVGElement, filename: string, format: "svg" | "png") {
  const view = svg.ownerDocument.defaultView ?? window;
  const background = view.getComputedStyle(svg.ownerDocument.body).backgroundColor || "white";
  const box = svg.getBoundingClientRect();
  const { clone, width, height } = standaloneSvg(svg, view, {
    background,
    width: Math.max(600, Math.round(box.width)),
  });

  if (format === "svg") {
    const url = URL.createObjectURL(new Blob([svgText(clone)], { type: "image/svg+xml" }));
    downloadUrl(url, `${filename}.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } else {
    downloadUrl(await svgToPngDataUrl(clone, width, height), `${filename}.png`);
  }
}
