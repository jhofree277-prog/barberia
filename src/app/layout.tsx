import type { Metadata, Viewport } from "next";
import "./globals.css";
import { negocio } from "@/config/negocio";
import { RegistrarPWA } from "@/components/RegistrarPWA";

export const metadata: Metadata = {
  title: negocio.seo.titulo,
  description: negocio.seo.descripcion,
  metadataBase: new URL(negocio.seo.url),
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Legends", statusBarStyle: "black-translucent" },
  icons: { icon: "/media/legends/icon-192.png", apple: "/media/legends/icon-192.png" },
  robots: negocio.seo.noindex ? { index: false, follow: false } : { index: true, follow: true },
  openGraph: {
    title: negocio.seo.titulo,
    description: negocio.seo.descripcion,
    type: "website",
    locale: "es_PE",
    siteName: negocio.nombreLargo,
    url: "/",
    images: [
      {
        url: negocio.ogImagen,
        width: negocio.ogAncho,
        height: negocio.ogAlto,
        alt: negocio.nombreLargo,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: negocio.seo.titulo,
    description: negocio.seo.descripcion,
    images: [negocio.ogImagen],
  },
};

/**
 * Datos estructurados del negocio. Se emiten porque ya hay dirección y ciudad
 * reales; si algún día faltara la dirección, no se publicaría JSON-LD para no
 * declarar a los buscadores una barbería inexistente.
 */
function datosEstructurados(): Record<string, unknown> | null {
  const { direccion, ciudad, pais } = negocio.ubicacion;
  if (!direccion || !ciudad) return null;
  const base = negocio.seo.url.replace(/\/+$/, "");
  const direccionPostal: Record<string, unknown> = {
    "@type": "PostalAddress",
    streetAddress: direccion,
    addressLocality: ciudad,
  };
  if (pais) direccionPostal.addressCountry = pais;
  const nodo: Record<string, unknown> = {
    "@context": "https://schema.org",
    // schema.org no define «BarberShop»; se declaran ambos: el tipo válido
    // (HairSalon) y el nombre de la marca.
    "@type": ["HairSalon", "BarberShop"],
    name: negocio.nombre,
    url: `${base}/`,
    image: `${base}${negocio.portada}`,
    address: direccionPostal,
  };
  if (negocio.contacto.telefono) nodo.telephone = negocio.contacto.telefono;
  return nodo;
}

/** Script anti-FOUC: marca la página como animable ANTES del primer pintado.
 * Si el motor de animaciones no arranca, un temporizador retira la clase. */
const SCRIPT_ANIMACION = `
(function () {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.documentElement.classList.add("anim");
    setTimeout(function () {
      if (!window.__legendsAnim) document.documentElement.classList.remove("anim");
    }, 3000);
  } catch (e) {}
})();
`;

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const ld = datosEstructurados();
  return (
    <html lang="es">
      <body className="min-h-dvh antialiased">
        <RegistrarPWA />
        {/* Script anti-FOUC: primer nodo del body, antes de que se pinte nada. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_ANIMACION }} />
        {ld ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
          />
        ) : null}
        {children}
      </body>
    </html>
  );
}
