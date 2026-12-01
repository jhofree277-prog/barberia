/** Pie: contacto, navegación y avisos. Los enlaces vacíos no aparecen. */
import Link from "next/link";
import { Instagram, Music2, MapPin, Clock } from "lucide-react";
import { negocio } from "@/config/negocio";
import type { AjustesNegocio } from "@/server/tipos";

const ENLACES = [
  { href: "/reservar", texto: "Reservar cita" },
  { href: "/#servicios", texto: "Servicios" },
  { href: "/aviso-privacidad", texto: "Aviso de privacidad" },
  { href: "/admin/acceso", texto: "Acceso del negocio" },
];

export default function Pie({ config }: { config?: AjustesNegocio }) {
  const { whatsapp, instagram, tiktok } = { ...negocio.contacto, whatsapp: config?.whatsappNumber || negocio.contacto.whatsapp };
  const direccion = config?.address || negocio.ubicacion.direccion;
  const ciudad = config?.city || negocio.ubicacion.ciudad;
  const referencia = config?.addressReference || negocio.ubicacion.nota;

  return (
    <footer className="grano border-t borde-fino bg-carbon-2">
      <div className="mx-auto max-w-[1600px] px-5 py-16 md:px-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={config?.logoUrl || negocio.logo}
              alt={negocio.nombre}
              width={negocio.logoAncho}
              height={negocio.logoAlto}
              className="h-8 w-auto md:h-9"
            />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-cemento">{negocio.lema}</p>
          </div>

          <div className="md:col-span-3">
            <h2 className="etiqueta mb-4">Dónde y cuándo</h2>
            <ul className="space-y-3 text-sm text-cemento">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ascua" aria-hidden="true" />
                {direccion ? (
                  <span>
                    {direccion}
                    {ciudad ? `, ${ciudad}` : ", Ica"}
                    <span className="block text-xs text-cemento-2">
                      {referencia || "Frente a la Catedral de la Plaza de Armas"}
                    </span>
                  </span>
                ) : (
                  <span className="text-cemento-2">Calle Bolívar #235, Ica</span>
                )}
              </li>
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ascua" aria-hidden="true" />
                <span>Lun–Sáb · 10:00–21:00</span>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h2 className="etiqueta mb-4">Enlaces</h2>
            <ul className="space-y-2 text-sm">
              {ENLACES.map((e) => (
                <li key={e.href}>
                  <Link href={e.href} className="text-cemento transition-colors hover:text-hueso">
                    {e.texto}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="etiqueta mb-4">Contacto</h2>
            <ul className="space-y-2 text-sm">
              {whatsapp ? (
                <li>
                  <a
                    href={`https://wa.me/${whatsapp.replace(/[^\d]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cemento transition-colors hover:text-hueso"
                  >
                    WhatsApp · {negocio.contacto.telefono || "+51 958 357 436"}
                  </a>
                </li>
              ) : null}
              {instagram ? (
                <li>
                  <a
                    href={instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-cemento transition-colors hover:text-hueso"
                  >
                    <Instagram className="h-4 w-4" aria-hidden="true" /> Instagram
                  </a>
                </li>
              ) : null}
              {tiktok ? (
                <li>
                  <a
                    href={tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-cemento transition-colors hover:text-hueso"
                  >
                    <Music2 className="h-4 w-4" aria-hidden="true" /> TikTok
                  </a>
                </li>
              ) : null}
              {!whatsapp && !instagram && !tiktok ? (
                <li className="text-cemento-2">
                  Redes y WhatsApp pendientes de configurar
                  <br />
                  <span className="text-xs">(aparecen al rellenarlos en negocio.ts / .env)</span>
                </li>
              ) : null}
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t borde-fino pt-6 text-xs text-cemento-2 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {negocio.nombreLargo}</p>
          <p>
            Fotos del propio negocio (ver <span className="text-cemento">CREDITOS.md</span>) · Hecho con Next.js
          </p>
        </div>
      </div>
    </footer>
  );
}
