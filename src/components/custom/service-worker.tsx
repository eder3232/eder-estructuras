"use client";

import { useEffect } from "react";

/**
 * Registra `public/sw.js` (ver ahí qué hace). **Solo en producción**: en
 * desarrollo un service worker cachearía el código viejo y el recargado en
 * caliente dejaría de verse.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin service worker la app anda igual, solo que sin conexión no.
    });
  }, []);
  return null;
}
