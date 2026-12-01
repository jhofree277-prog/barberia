import type { MetadataRoute } from "next";
import { negocio } from "@/config/negocio";

/** Dinámico: el interruptor `SEO_INDEX` surte efecto al reiniciar, sin recompilar. */
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = negocio.seo.url.replace(/\/+$/, ""); // dominio real vía SITE_URL
  if (negocio.seo.noindex) return [];
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/reservar`, changeFrequency: "weekly", priority: 0.8 },
  ];
}
