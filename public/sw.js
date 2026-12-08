/*
 * El service worker de la app: funciona sin conexión después de la primera
 * visita. Sitio estático (Cloudflare), así que alcanza con dos reglas:
 *
 * - Lo que lleva hash en el nombre (`/_next/static/…`) y las imágenes nunca
 *   cambian: primero la caché.
 * - Las páginas y los datos de navegación (RSC, `.txt`): primero la red, para
 *   que un deploy se vea enseguida; sin red, la última copia guardada.
 *
 * Al cambiar estas reglas, subir VERSION: el `activate` borra las cachés viejas.
 */
const VERSION = "v1";
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;

/*
 * Las páginas que se guardan al instalar, con todo lo que cargan de entrada:
 * así, después de la primera visita, funciona sin conexión cualquier sistema y
 * no solo los que se abrieron. Mantener al día con `systemLinks` y
 * `theoryLinks` de `src/lib/site-config.ts`. Lo que se carga aparte (la escena
 * 3D, el parser de cuentas) se guarda la primera vez que se usa con conexión.
 */
const PRECACHE = ["/", "/springs", "/armaduras-2d", "/armaduras-3d", "/frame2d", "/frame2d-seismic", "/estabilidad"];

async function precache() {
  const pages = await caches.open(PAGES);
  const statics = await caches.open(STATIC);
  await Promise.all(
    PRECACHE.map(async (path) => {
      try {
        const res = await fetch(path, { cache: "no-cache" });
        if (!res.ok) return;
        const html = await res.clone().text();
        await pages.put(path, res);
        const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s\\)]+/g) ?? [])];
        await Promise.all(
          assets.map(async (asset) => {
            if (await statics.match(asset)) return;
            const file = await fetch(asset);
            if (file.ok) await statics.put(asset, file);
          }),
        );
      } catch {
        // Sin conexión a mitad de la instalación: se guardará al navegar.
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, PAGES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/icons/") ||
  /\.(png|jpg|jpeg|svg|ico|webp|woff2?)$/.test(url.pathname);

const isPage = (request, url) =>
  request.mode === "navigate" ||
  request.headers.get("RSC") === "1" ||
  url.searchParams.has("_rsc") ||
  url.pathname.endsWith(".txt") ||
  url.pathname === "/manifest.webmanifest";

const save = (cacheName, request, response) => {
  if (response.ok) {
    const copy = response.clone();
    caches.open(cacheName).then((cache) => cache.put(request, copy));
  }
  return response;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => save(STATIC, request, res))));
    return;
  }

  if (isPage(request, url)) {
    event.respondWith(
      fetch(request)
        .then((res) => save(PAGES, request, res))
        .catch(() =>
          caches
            .match(request, { ignoreSearch: request.mode === "navigate" })
            .then((hit) => hit || (request.mode === "navigate" ? caches.match("/") : Response.error())),
        ),
    );
  }
});
