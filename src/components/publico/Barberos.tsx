/** Barberos: cinco perfiles ilustrados de demostración con reserve directo.
 * Las fotos reales registradas en la BD se muestran aparte, con prioridad
 * informativa, sin suplantar los perfiles de ejemplo.
 */
import Link from "next/link";
import type { Barbero } from "@/server/tipos";
import { BARBEROS_DEMO } from "@/config/galeria";

/** Los SVG ilustrados no cuentan como foto real del equipo. */
function esFotoReal(foto: string | null): boolean {
  return !!foto && !foto.includes("/media/legends/avatars/") && !foto.toLowerCase().endsWith(".svg");
}

export default function Barberos({ barberos }: { barberos: Barbero[] }) {
  const reales = barberos.filter((b) => esFotoReal(b.foto)).slice(0, 10);

  return (
    <section id="barberos" className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-36">
      <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="etiqueta mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-oro" aria-hidden="true" />
            04 — Barberos
          </p>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
            <span className="linea-inner block">Manos fijas,</span>
          </h2>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
            <span className="linea-inner block">criterio propio.</span>
          </h2>
        </div>
        <p data-revelar className="max-w-xs text-sm leading-relaxed text-cemento">
          Cada perfil con su especialidad. Reserva tu hora y elige barbero durante el proceso.
        </p>
      </div>

      <p className="mb-10 max-w-2xl border-l-2 border-oro/70 bg-carbon-2/60 p-4 text-sm leading-relaxed text-cemento">
        <strong className="font-semibold text-hueso">Perfiles provisionales de demostración.</strong>{" "}
        Los cinco retratos ilustrados son ejemplos temporales, no retratos de personas reales ni
        testimonios. Se sustituyen por las fotos del equipo cuando el negocio las registre desde
        el panel; las fotos reales disponibles se listan más abajo.
      </p>

      <ul className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-3">
        {BARBEROS_DEMO.map((b, i) => (
          <li
            key={b.id}
            data-revelar
            className={i === 1 ? "lg:mt-20" : i === 2 ? "lg:mt-10" : ""}
          >
            <figure className="group relative overflow-hidden">
              <div data-imagen-revelar className="overflow-hidden bg-carbon-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.avatar}
                  alt={`${b.nombre}: avatar ilustrado de demostración`}
                  loading="lazy"
                  decoding="async"
                  width={400}
                  height={400}
                  className="aspect-square w-full object-cover transition-all duration-500 group-hover:scale-[1.02]"
                />
              </div>
              <span className="etiqueta absolute left-3 top-3 bg-carbon/75 px-2 py-1 text-hueso/80">
                Demo · {b.especialidad}
              </span>
            </figure>
            <h3 className="display mt-5 text-3xl text-hueso">{b.nombre}</h3>
            <p className="mt-2 text-sm leading-relaxed text-cemento">{b.descripcion}</p>
            <Link
              href="/reservar"
              className="mt-4 inline-block border-b border-oro pb-1 text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-hueso transition-colors hover:text-oro"
            >
              Reservar cita
            </Link>
          </li>
        ))}
      </ul>

      {reales.length > 0 ? (
        <div className="mt-16 border-t borde-fino pt-8">
          <p className="etiqueta mb-4">Equipo registrado · fotos reales</p>
          <ul className="flex flex-wrap gap-x-8 gap-y-4">
            {reales.map((b) => (
              <li key={b.id} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.foto as string}
                  alt={b.nombre}
                  loading="lazy"
                  width={48}
                  height={48}
                  className="h-12 w-12 rounded-full border border-oro/40 object-cover"
                />
                <span className="text-sm text-hueso">{b.nombre}</span>
                <Link
                  href={`/reservar?barbero=${b.id}`}
                  className="etiqueta text-oro underline-offset-4 hover:underline"
                >
                  Reservar
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
