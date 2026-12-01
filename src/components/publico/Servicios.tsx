/** Servicios y precios: lista editorial (nada de tarjetas de tres columnas).
 * Los precios salen de la base de datos y están en soles peruanos. */
import Link from "next/link";
import { precio } from "@/lib/formato";
import type { Servicio } from "@/server/tipos";

export default function Servicios({ servicios }: { servicios: Servicio[] }) {
  const categorias = [...new Set(servicios.map((s) => s.categoria))];

  return (
    <section id="servicios" className="border-y borde-fino bg-carbon-2">
      <div className="grano mx-auto grid max-w-[1600px] grid-cols-1 gap-10 px-5 py-24 md:px-10 md:py-32 lg:grid-cols-12 lg:gap-6">
        {/* Encabezado fijo */}
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <p className="etiqueta mb-6 flex items-center gap-3">
              <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
              01 — Servicios
            </p>
            <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
              <span className="linea-inner block">Carta corta,</span>
            </h2>
            <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
              <span className="linea-inner block">hecha bien.</span>
            </h2>
            <p data-revelar className="mt-6 max-w-xs leading-relaxed text-cemento">
              Carta corta, sin relleno. Elige el servicio que necesitas hoy; si dudas,
              consúltalo en la silla y lo ajustamos.
            </p>
            <p className="mt-6 border-l-2 border-ascua/70 pl-3 text-xs leading-relaxed text-cemento-2">
              Precios en soles peruanos (S/) según los datos registrados en el sistema; son
              orientativos hasta que el negocio confirme la carta desde el panel. Un servicio
              marcado como «A cotizar» se presupuesta en el local.
            </p>
            <Link
              href="/reservar"
              className="mt-8 inline-block border border-hueso/25 px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-hueso transition-colors hover:bg-hueso hover:text-carbon"
            >
              Reservar cita
            </Link>
          </div>
        </div>

        {/* Lista */}
        <div className="lg:col-span-7 lg:col-start-6">
          {categorias.map((categoria) => (
            <div key={categoria} className="mb-12 last:mb-0">
              <h3 className="etiqueta mb-4 border-b borde-fino pb-3 text-cemento-2">{categoria}</h3>
              <ul>
                {servicios
                  .filter((s) => s.categoria === categoria)
                  .map((s, i) => (
                    <li key={s.id} data-revelar className="group border-b borde-fino">
                      <div className="flex items-baseline gap-4 py-6 transition-colors group-hover:bg-carbon-3/40 md:gap-6">
                        <span className="etiqueta hidden w-8 shrink-0 text-cemento-2 md:block">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                            <h4 className="display text-2xl text-hueso md:text-3xl">
                              {s.nombre}
                            </h4>
                            <span className="display text-2xl text-hueso md:text-3xl">{precio(s.precio_cents)}</span>
                          </div>
                          <p className="mt-2 max-w-lg text-sm leading-relaxed text-cemento">{s.descripcion}</p>
                          <p className="etiqueta mt-3 text-cemento-2">{s.duracion_min} min</p>
                        </div>
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
