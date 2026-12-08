import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

// El sitio es un export estático: el archivo se genera una vez, al compilar.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
