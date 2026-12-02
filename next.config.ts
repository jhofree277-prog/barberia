import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las imágenes se sirven pre-optimizadas desde /public (WebP, 800 y 1600 px),
  // generadas en la fase de medios. Evita requerir sharp en tiempo de ejecución.
  images: { unoptimized: true },
  // NOTA: Next.js 15.5 tiene una regresión (vercel/next.js#84750) por la que los
  // metadatos de las rutas dinámicas se emiten en <body> en lugar de <head>.
  // Declarar que todos los agentes son «HTML-limited» desactiva ese streaming de
  // metadatos y los devuelve a <head> (imprescindible para SEO y redes sociales).
  htmlLimitedBots: /.*/,
};

export default nextConfig;
