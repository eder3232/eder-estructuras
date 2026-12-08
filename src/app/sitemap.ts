import type { MetadataRoute } from "next";

import { siteConfig, systemLinks, theoryLinks } from "@/lib/site-config";

export const dynamic = "force-static";

/** La home, los sistemas y la teoría: sale de las mismas listas que la navegación. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteConfig.url, priority: 1 },
    ...[...systemLinks, ...theoryLinks].map((link) => ({ url: `${siteConfig.url}${link.href}`, priority: 0.8 })),
  ];
}
