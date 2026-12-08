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
| 2 | Visor 2D táctil: lienzo adaptable con zoom/pan/ajustar, tocar = hover, lectura de N/V/M en todo el pórtico, amplitud | ✅ |
| 3 | El sistema en el celular: pestañas, dibujo al lado en PC, tablas con columna fija, menú hamburguesa | ✅ («Editar fila» pasó al 4, con el inspector) |
| 4 | Editar dibujando: herramientas, inspector, deshacer/rehacer, generadores, JSON y enlace para compartir | ✅ |
| 5 | Procedimiento interactivo: ensamblaje reproducible, elemento → celdas de K, GDL y ejes locales dibujados | ✅ |
| 6 | Práctica v2: pistas, explicación del error, ejercicios nuevos, progreso guardado | ✅ |
| 7 | PWA, 3D (valores axiales, Play, vistas) y rendimiento | ✅ |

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

## Sprint 2 — lo que entró

- **El lienzo 2D (`diagram-2d/svg-canvas.tsx`) se adapta al ancho** (`aspect-square w-full max-w-[500px]`; antes 320 px
  fijos en el celular y 500 en la PC) y **se acerca**:
  - pellizcar con dos dedos; arrastrar desplaza **solo si ya está acercado** (en el encuadre ajustado un dedo sigue
    moviendo la página, que es larga);
  - en la PC, **Ctrl + rueda** y el pellizco del trackpad. La rueda sola baja la página, a propósito: secuestrarla
    deja atrapado al que scrollea;
  - botones `+`, `−` y «Ajustar», que se esconden en los lienzos chicos (la sección de `K`, con una container query).
  - El acercamiento se guarda **relativo al encuadre ajustado** (`zoomAround`, `zoomedBox`, con tests): la deformada
    se anima y su encuadre cambia, y así la vista la sigue sin un efecto que la resetee.
  - Todo se agranda con el zoom, textos incluidos: en el celular es justamente para leerlos.
- **Tocar = pasar el mouse** (N3 y N4 en el celular):
  - en el esquema, tocar un nudo o una barra enciende su fila y queda encendida; tocar el fondo la apaga;
  - en la tabla, enfocar un campo de la fila (tocarlo, o llegar con Tab) enciende su dibujo;
  - en una matriz, tocar una celda la fija (reciprocidad y «de dónde sale este número»); tocarla otra vez la suelta.
  - Un arrastre no cuenta como toque: el lienzo se come el `click` que sigue a un desplazamiento.
- **Lectura de N, V y M en cualquier punto del pórtico y de la envolvente**, no solo en la barra aislada: la barra más
  cercana al cursor o al dedo, con un marcador sobre ella y el valor abajo (`diagram-2d/probe.ts`, con tests). Con el
  mouse sigue al cursor; un toque o un click la fija.
- **Amplitud** de los diagramas N/V/M (×0.25 a ×3), para ver un esfuerzo chico.

## Sprint 3 — lo que entró

- **Pestañas Modelo / Resultados / Procedimiento** en los cinco sistemas (`custom/system-tabs.tsx`, con test):
  - fijas arriba al bajar; la activa va a la URL (`?tab=resultados`), con `useSyncExternalStore` y no con
    `useSearchParams`, que en el export estático pide un `Suspense` y deja la página en blanco hasta hidratar;
  - **las tres quedan montadas** (se esconden): volver a una pestaña es volver a lo que estaba abierto;
  - al cambiar de pestaña con la página bajada se vuelve al principio de su contenido.
- **El panel de cálculo de cada sistema es uno solo y se dibuja dos veces**: en Procedimiento sus secciones del
  método (grados de libertad, ensamblaje, partición) y en Resultados el resto (fuerzas, diagramas, deformada,
  equilibrio). Lo decide un contexto (`usePanelPart`), así los estados sin resultados —vacío, error, mecanismo— salen
  en las dos pestañas sin escribirlos dos veces. Las secciones conservan su número: «4. Fuerzas internas» abre
  Resultados porque sigue al «3» del procedimiento.
- **En sismo**: Modelo lleva las tablas, el sismo y las combinaciones; Resultados, la rigidez lateral, las derivas y la
  envolvente; Procedimiento, el de cada caso **entero** (ahí el panel va con `part="all"`). Los errores de datos se
  muestran en Modelo con los del caso CS (la geometría y los nombres son comunes a los tres casos).
- **Modelo, en la PC (≥ 1280 px)**: las tablas a la izquierda y el esquema a la derecha, fijo al bajar. Se edita una
  fila y se ve el dibujo cambiar. Las tablas anchas de `/frame2d` (cargas, FEM) van debajo, a todo el ancho. Se
  descartó `resizable`: con el esquema fijo de 28 rem no hacía falta.
- **En el celular**: el esquema arriba; la **columna del nombre fija** al deslizar una tabla de lado
  (`custom/sticky-name.ts`; los `+`/`−` sí se van); la **nota de unidades plegada** a su primera oración; «Volver al
  ejemplo inicial» solo con el ícono y «Excel» sin el «Descargar»; la cabecera del panel que envuelve (desbordaba la
  página 37 px). Medido: ninguna de las 15 combinaciones sistema × pestaña desborda a 390 px.
- **Menú hamburguesa** (`custom/mobile-nav.tsx`, un `Sheet` lateral) debajo de 768 px: la barra ocupaba 270 px de alto
  antes de llegar al sistema. Avance de S2, no su cierre.
- **«Editar fila» en un `Drawer`** pasa al sprint 4: es el mismo formulario que el inspector de un nudo o una barra, y
  se hace una vez.

## Sprint 4 — lo que entró

- **Editar dibujando** en `/armaduras-2d`, `/frame2d` y `/frame2d-seismic` (`custom/editor/structure-editor.tsx`):
  herramientas Elegir / Nudo / Barra / Borrar sobre el mismo esquema.
  - **Barra**: dos toques o un arrastre; sigue desde el último nudo (tocarlo otra vez termina; Escape suelta). Crea los
    nudos que falten. Mientras se dibuja se leen **L y el ángulo** en vivo.
  - **Ajuste** (`lib/editor/snapping.ts`): a un nudo, al punto medio de una barra, a 0/45/90° desde el inicio (a 45°,
    con los catetos en la cuadrícula) y a la cuadrícula, de paso «redondo» (1, 2 o 5 × 10ⁿ). La cuadrícula se ve solo
    mientras se dibuja.
  - **Borrar** un nudo se lleva sus barras, y en `/frame2d` las cargas de esas barras (y en el sismo, las cargas por
    caso del nudo).
  - **Mover** un nudo se arrastra con el mouse. Con el dedo no: en la herramienta Elegir el gesto desplaza la página
    (si no, el dibujo atraparía el scroll); se mueve escribiendo x, z en el inspector.
  - El encuadre se queda quieto mientras dura un gesto: si se reacomodara, el dibujo se correría bajo el dedo.
- **El editor escribe en las mismas filas que las tablas** (`lib/editor/editor-atoms.ts`): las filas nuevas las crean
  las acciones de los botones «+», así un nudo dibujado y uno tipeado son iguales (nombre libre, sección heredada).
- **Inspector**: tocar un nudo o una barra (o **«Editar»**, el lápiz junto al nombre de cada fila) abre sus campos uno
  debajo del otro: debajo del dibujo en la PC, en un panel que sube desde abajo en el celular. Nudo: nombre, x, z,
  apoyos y cargas; barra: nombre, A, (I), E y, en `/frame2d`, «Agregar una carga». Es el «Editar fila» del sprint 3.
- **Deshacer / rehacer de todo** (`lib/model-history.ts`, botones ↶ ↷ y Ctrl+Z / Ctrl+Y) en los cinco sistemas. Guarda
  una foto del modelo en cada cambio, mirando el modelo persistible (como el guardado automático): una celda, una fila
  borrada, un dibujo o un ejemplo. Los cambios seguidos (un arrastre) se deshacen juntos. Dentro de un campo, Ctrl+Z es
  del navegador.
- **Generadores** (`lib/editor/generators.ts`): pórtico de n vanos × m pisos (base empotrada o articulada) y armaduras
  Pratt, Howe y Warren. Reemplazan el modelo y se deshacen como cualquier cambio.
- **El modelo fuera de la app** (`lib/model-file.ts`, menú «Archivo»): guardar como `.json`, abrir un `.json` y
  **copiar un enlace** que lleva el modelo comprimido en el `#` (no viaja al servidor, y el sitio es estático). Un
  archivo de otro sistema o incompleto no se carga y dice por qué. Cierra N1.

## Sprint 5 — lo que entró

- **Ensamblaje paso a paso** (`custom/assembly-steps.tsx`), ahora la vista por defecto en los cuatro sistemas: anterior /
  siguiente / reproducir y un deslizador. Cada paso dice a qué filas y columnas van los grados de libertad de la barra,
  y sus números **caen** en `K` (las celdas que cambian aparecen con una animación). En los sistemas planos, al lado,
  el dibujo con la barra del paso señalada y la posición de cada GDL bajo su nudo. «Todos los pasos» deja la vista de
  antes (D14 sigue valiendo ahí).
- **Matriz ↔ modelo en los dos sentidos** (`custom/linked-global-equation.tsx`), en `/armaduras-2d`, `/frame2d` (y el
  sismo) y `/armaduras-3d`:
  - celda → barras (N4, que era solo de `/armaduras-2d`): qué barras aportan a la celda y cuánto;
  - **barra → celdas**, lo que faltaba: elegir una barra (en la lista o tocándola en el dibujo) resalta en `K` las
    celdas donde cae su matriz.
  - En 3D va sin dibujo (no entra chico al lado de la matriz): las barras se eligen de la lista.
- **Los GDL en el dibujo** (`diagram-2d/model-sketch.tsx`, `nodeNotes` del esquema): en la sección 1, el modelo con la
  posición de cada grado de libertad bajo su nudo, la misma de la tabla «Posición». Cambian con «restringidos arriba».
- **Girá la barra: qué hace T** (`custom/transformation-explorer.tsx`), en `/armaduras-2d` y `/frame2d`: la misma barra
  a cualquier ángulo θ (deslizador y 0/30/45/90°), con sus ejes locales x′, y′ dibujados, y `T`, `k` y la matriz en
  ejes globales recalculadas con los mismos elementos del motor. Se ve que `k` no cambia y que todo lo que depende de
  la inclinación está en `T`.
- **Desplazamiento unitario en `/frame2d`** (`results/unit-displacement.tsx`), lo que `/armaduras-2d` tenía desde N5:
  1 en un corrimiento **o un giro**, y las fuerzas y momentos que lo sostienen son la columna de `K`. Las barras se
  dibujan curvas (Hermite): un giro unitario no corre ningún nudo, y con rectas no se vería nada.
- No entró: el desplazamiento unitario en 3D (necesita el visor 3D, sprint 7).

## Sprint 6 — lo que entró

- **Por qué está mal, no solo que está mal** (`lib/practice/diagnose.ts`, en los ejercicios de los cuatro sistemas):
  - en valores: el error que el ejercicio conoce (EA/L sin transformar, c y s cambiados, solo la parte axial, el
    término de `k` local, el aporte de una sola barra, `wL²/8` en vez de `wL²/12`, contar desde 1…); si no, el signo
    cambiado, el doble, la mitad, o el valor de otra celda (fila o columna cambiada);
  - en «¿dónde aporta?»: falta la diagonal, faltan cruces, o sobran filas o columnas enteras.
- **Pistas**: la fórmula de la celda en la que se está escribiendo, con los números de esa barra (EA/L, c, s, 12EI/L³…).
- **Ejercicios nuevos** (`custom/practice-exercises.tsx`, en `/armaduras-2d` y `/frame2d`): **numerar** los GDL (con o
  sin «restringidos arriba»), **sumar una celda de K** (celdas con dos aportes o más), **resolver** `Uf`, el **FEM**
  de una barra cargada (`/frame2d`), y una **barra al azar con semilla**: el mismo número da la misma barra, así que
  se puede dictar («el 4182»).
- **Lo resuelto queda marcado** (`lib/practice/progress.ts`, `custom/practice-hub.tsx`): una ✓ en el tipo de
  ejercicio y en cada barra, guardado en el navegador por sistema, con «Borrar el registro». **Sin puntaje ni
  rachas**: el test «no un puntaje» sigue, y hay uno nuevo que lo cuida en el registro.
- `/armaduras-3d` y `/springs` ganan el diagnóstico y las explicaciones (son de los ejercicios genéricos) pero siguen
  con sus dos ejercicios de siempre.

## Sprint 7 — lo que entró

- **App instalable y sin conexión** (`app/manifest.ts`, `public/sw.js`, `custom/service-worker.tsx`):
  - manifest estático (`force-static`, como robots y sitemap) con íconos de 192, 512 y maskable en `public/icons/`;
  - el service worker se registra **solo en producción** (en desarrollo taparía el recargado en caliente);
  - estáticos con hash e imágenes, primero de la caché; páginas y datos RSC, primero de la red (un deploy se ve
    enseguida) y sin red la última copia;
  - al instalarse guarda **las 7 páginas** y todo lo que cargan de entrada: después de la primera visita funciona
    sin conexión cualquier sistema, también los que no se abrieron. Lo que se carga aparte (la escena 3D, el parser
    de cuentas) se guarda la primera vez que se usa con conexión. La lista de páginas vive en `sw.js` y hay que
    mantenerla al día con `site-config.ts`; al cambiar las reglas, subir `VERSION`.
  - Probado sobre el build servido estático: con solo abrir la home, `/frame2d` abre sin conexión y responde.
- **3D** (`diagram-3d/deformed-scene.tsx`, `scene-canvas.tsx`):
  - **Play** de la deformada (de 0 al factor actual, como en 2D);
  - **fuerza axial en cada barra**, encendible, en verde/rojo según tracción/compresión;
  - **vistas 3D, Planta, Frente y Lado** en el lienzo (reemplazan a «Recentrar»: cualquiera reencuadra).
- **Rendimiento**:
  - la home **no carga KaTeX ni mathjs** como JS: es un server component y sus dos fórmulas salen como HTML (solo
    queda el CSS de KaTeX, que esas fórmulas necesitan). Medido en el build: 732 KB de JS, todo framework, navbar y
    toasts;
  - el **parser de cuentas de mathjs** (`evaluate`, ~450 KB de los ~670 KB de mathjs medidos con esbuild) salió del
    paquete de las páginas: `lib/formula.ts` lee un número común al instante y baja el parser aparte la primera vez
    que hace falta —al tocar una celda o al abrir un ejercicio, antes de terminar de escribir—. En el build quedó en
    un chunk propio de 219 KB que no está entre los iniciales; `/frame2d` pasó de 2222 a 2007 KB de JS inicial.
  - El resto de mathjs (`inv`, `multiply`…) es el motor y se queda: sin él no hay resultados que mostrar.
