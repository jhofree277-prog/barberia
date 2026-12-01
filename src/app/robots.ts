import type { MetadataRoute } from "next";
import { negocio } from "@/config/negocio";

/** Dinámico: el interruptor `SEO_INDEX` surte efecto al reiniciar, sin recompilar. */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = negocio.seo.url.replace(/\/+$/, "");
  if (negocio.seo.noindex) {
    // Negocio provisional: bloquear todo hasta activar SEO_INDEX=1
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
