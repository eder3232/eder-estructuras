# UX en el celular, edición gráfica y procedimiento interactivo (2026-12-08)

> Plan aprobado por el usuario el **2026-12-08**, después de revisar la app en producción contra su primera versión
> (`thesis-structures`) y contra apps de referencia. Siete sprints, encadenados, en la rama
> `feat/ux-movil-y-procedimiento`: un commit (o unos pocos) por sprint.

## Por qué

El motor, el procedimiento y los cinco sistemas están cerrados para la v1. Lo débil es **cómo se usa**, sobre todo en
un celular:

- la entrada es solo por tablas de 11–15 columnas;
- el dibujo tiene tamaño fijo, sin zoom, y va debajo de todo;
- los vínculos tabla ↔ dibujo (N3) y matriz ↔ modelo (N4) son de mouse;
- no hay deshacer, importar, exportar ni generadores;
- el procedimiento es completo pero estático;
- la práctica no da pistas ni guarda progreso;
- no se puede descargar una imagen;
- no es PWA, y todas las rutas tenían el mismo título.

## Decisiones del usuario

- **Práctica:** pistas, explicación del error y progreso guardado, **sin puntaje ni rachas**. El test «no un puntaje»
  se mantiene.
- **Página de cada sistema:** pestañas **Modelo / Resultados / Procedimiento**. En PC el dibujo va al lado de las
  tablas.
- **La accesibilidad no es prioridad:** entra solo si sale gratis, y nunca a costa de la UI/UX.
- Siguen vigentes U5 (sin unidades), D15 (el solver invierte) y no tocar `src/components/ui/`.

## Los sprints

| # | Qué | Estado |
|---|---|---|
| 1 | Arreglos rápidos: M2, filas con error marcadas, teclado del celular, ruido en Excel, metadata/robots/sitemap/OG, «Descargar imagen» | ✅ |
| 2 | Visor 2D táctil: lienzo adaptable con zoom/pan/ajustar, tocar = hover, lectura de N/V/M en todo el pórtico, amplitud | |
| 3 | El sistema en el celular: pestañas, dibujo al lado en PC, tablas con columna fija y «Editar fila», menú hamburguesa | |
| 4 | Editar dibujando: herramientas, inspector, deshacer/rehacer, generadores, JSON y enlace para compartir | |
| 5 | Procedimiento interactivo: ensamblaje reproducible, elemento → celdas de K, GDL y ejes locales dibujados | |
| 6 | Práctica v2: pistas, explicación del error, ejercicios nuevos, progreso guardado | |
| 7 | PWA, 3D (valores axiales, Play, vistas) y rendimiento | |

## Sprint 1 — lo que entró

- **M2, nombres repetidos** (`src/lib/duplicate-names.ts`): un nudo o un elemento con el nombre de otro es un
  **error**, no un aviso, porque deja ambiguas las etiquetas de todas las matrices. Se señala la segunda aparición: la
  primera es la que ya estaba. Alcanza a los cinco sistemas (sismo, a través de `solveFrame2D`).
- **Las filas con un error o un aviso se marcan en rojo**, en la tabla y en el dibujo. Es el uso de `refId` que
  `pendientes-comparacion.md` pedía resolver junto con M2. Sale de `ResultsHighlightProvider`
  (`custom/results-highlight-provider.tsx`), que lee el átomo de resultados y es derivado: no puede quedar viejo.
- **Tocar una alerta lleva a su fila**, la enfoca y la enciende en el dibujo. El foco se da **antes** del
  `scrollIntoView`: si va después, corta el desplazamiento suave a mitad de camino (lo encontró la prueba en el
  navegador).
- **`FormulaInput` en el celular:** sin autocorrector ni mayúscula inicial, y con la tecla «Listo». **No lleva
  `inputMode="decimal"`**, que estaba en el plan: el teclado decimal de iOS no trae el signo menos ni `*`, y sin eso no
  se carga una fuerza negativa ni una expresión.
- **El ruido numérico en Excel** (`-2.22E-15` donde va 0): lo calcula Excel con las fórmulas vivas, así que se limpia
  lo que se muestra y no el valor. Las celdas calculadas llevan el formato `[<-1E-12]-General;[>1E-12]General;0`.
  Verificado contra Excel por COM: el ruido se ve como `0`, y `3E-08`, `-4.5E-06` y `1/3` se ven igual que antes.
  En pantalla ya estaba resuelto (`formatScaled`).
- **Un título por ruta**: cada sistema y `/estabilidad` tiene un `layout.tsx` de servidor con su `metadata` (las
  páginas son client components y no pueden exportarla). Además `robots.ts`, `sitemap.ts` (de las mismas listas que la
  navegación), `metadataBase`, Open Graph y una imagen OG (`app/opengraph-image.png`, una armadura dibujada). **Es un
  PNG estático y no un `opengraph-image.tsx`**: con el export estático la versión generada sale como un archivo sin
  extensión (`out/opengraph-image`), y Cloudflare elige el `Content-Type` por la extensión. Se borraron los cinco SVG sobrantes del template en `public/`.
- **«Descargar imagen»** en la esquina de cada lienzo 2D (esquema, deformada, N/V/M del pórtico, la barra aislada y la
  envolvente), en PNG o SVG, tal como se ve (mismo tema y encuadre). La parte común con el Excel —pasar los estilos a
  la línea, el fondo, rasterizar— salió de `schema-png.tsx` a `diagram-2d/svg-export.ts`.
