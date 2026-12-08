import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

// Export estático: el manifest se genera una vez, en el build (como robots y sitemap).
export const dynamic = "force-static";

/**
 * La app instalable (PWA): con el service worker de `public/sw.js`, se abre
 * desde el inicio del celular y funciona sin conexión después de la primera
 * visita — en clase, con mala señal, es la diferencia entre usarla o no.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: "Estructuras",
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#fcfaf6",
    theme_color: "#fcfaf6",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
