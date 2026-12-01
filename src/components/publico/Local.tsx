/** Local: fotos del espacio + dirección (o espacio marcado si aún no existe).
 * La dirección NO se inventa: mientras sea null se muestra un hueco claro. */
import { MapPin } from "lucide-react";
import { negocio } from "@/config/negocio";
import type { AjustesNegocio } from "@/server/tipos";
import BotonCompartir from "@/components/publico/BotonCompartir";
import { obtenerHorarioGlobal } from "@/server/repos/ajustes";

const NOMBRES: Record<string, string> = {
  "1": "Lunes",
  "2": "Martes",
  "3": "Miércoles",
  "4": "Jueves",
  "5": "Viernes",
  "6": "Sábado",
  "0": "Domingo",
};

/** Agrupa días consecutivos con el mismo tramo para no repetir la tabla. */
function horarioLegible(): { dia: string; horas: string }[] {
  const h = obtenerHorarioGlobal();
  const filas: { dia: string; horas: string }[] = [];
  let acumulado: { grupo: string; horas: string } | null = null;

  for (const clave of ["1", "2", "3", "4", "5", "6", "0"]) {
    const t = h[clave];
    const horas = !t?.activo
      ? "Cerrado"
      : t.descansos.length
        ? `${t.desde} – ${t.hasta} (descanso ${t.descansos[0].desde} – ${t.descansos[0].hasta})`
        : `${t.desde} – ${t.hasta}`;

    if (acumulado && acumulado.horas === horas) {
      acumulado.grupo = acumulado.grupo.replace(/ a .*$/, "") + ` a ${NOMBRES[clave]}`;
    } else {
      if (acumulado) filas.push({ dia: acumulado.grupo, horas: acumulado.horas });
      acumulado = { grupo: NOMBRES[clave], horas };
    }
  }
  if (acumulado) filas.push({ dia: acumulado.grupo, horas: acumulado.horas });
  return filas;
}

export default function Local({ config }: { config?: AjustesNegocio }) {
  const ciudad = config?.city || negocio.ubicacion.ciudad;
  const direccion = config?.address || negocio.ubicacion.direccion;
  const referencia = config?.addressReference || negocio.ubicacion.nota;
  const horario = horarioLegible();

  return (
    <section id="local" className="border-y borde-fino bg-carbon-2">
      <div className="grano mx-auto grid max-w-[1600px] grid-cols-1 gap-10 px-5 py-24 md:px-10 md:py-32 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-5">
          <p className="etiqueta mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
            05 — Local
          </p>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,4.6rem)] text-hueso">
            <span className="linea-inner block">El sitio</span>
          </h2>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,4.6rem)] text-hueso">
            <span className="linea-inner block">donde ocurre.</span>
          </h2>

          <div data-revelar className="mt-8 space-y-7">
            {negocio.sedes.map((sede) => (
              <div key={sede.direccion} className="flex items-start gap-3">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-ascua" aria-hidden="true" />
                <div>
                  <p className="text-hueso">
                    {sede.direccion}
                    {ciudad ? `, ${ciudad}` : ""}
                  </p>
                  <p className="etiqueta mt-1.5">
                    {sede.nombre} · {sede.referencia}
                  </p>
                  <a
                    href={sede.mapaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-2 border-b border-hueso/40 pb-1 text-sm uppercase tracking-[0.18em] text-hueso/90 hover:border-hueso"
                  >
                    Cómo llegar
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div data-revelar className="mt-10">
            <h3 className="etiqueta mb-4 border-b borde-fino pb-3">Horario de atención</h3>
            <dl className="divide-y divide-cemento-2/30">
              {horario.map(({ dia, horas }) => (
                <div key={dia} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-hueso/90">{dia}</dt>
                  <dd className="text-right text-cemento">{horas}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-cemento-2">
              Horario de la sede Centro. Se actualiza desde el panel del negocio.
            </p>
          </div>

          <div data-revelar className="mt-8 border-t borde-fino pt-6">
            <h3 className="etiqueta mb-2">WhatsApp oficial</h3>
            <a
              href={`https://wa.me/${(config?.whatsappNumber || negocio.contacto.whatsapp || "51958357436").replace(/[^\d]/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="display text-3xl text-oro transition-colors hover:text-oro-claro md:text-4xl"
            >
              {negocio.contacto.telefono || "+51 958 357 436"}
            </a>
          </div>

          <div data-revelar className="mt-8 flex flex-wrap gap-4">
            <BotonCompartir
              titulo={negocio.nombreLargo}
              texto={`${direccion || "Calle Bolívar #235"}, ${ciudad || "Ica"}`}
              disponible={true}
            />
          </div>
        </div>

        {/* Fotos del local */}
        <div className="grid grid-cols-1 gap-4 lg:col-span-6 lg:col-start-7 lg:grid-cols-2">
          <figure data-imagen-revelar className="overflow-hidden lg:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/local-01-1600.webp"
              srcSet="/media/local-01-800.webp 800w, /media/local-01-1600.webp 1600w"
              sizes="(max-width: 1023px) 100vw, 50vw"
              alt="Interior de barbería"
              loading="lazy"
              decoding="async"
              width={1600}
              height={1067}
              className="aspect-[3/2] w-full object-cover"
            />
          </figure>
          <figure data-imagen-revelar className="overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/local-02-800.webp"
              srcSet="/media/local-02-800.webp 800w, /media/local-02-1600.webp 1600w"
              sizes="(max-width: 1023px) 100vw, 23vw"
              alt="Detalle de material de barbería"
              loading="lazy"
              decoding="async"
              width={800}
              height={1200}
              className="aspect-[4/5] w-full object-cover"
            />
            <figcaption className="etiqueta mt-2">Detalle · foto de referencia</figcaption>
          </figure>
          <div className="flex items-end">
            <p className="text-sm leading-relaxed text-cemento">
              Fotos del propio negocio. Los detalles de referencia son de Unsplash mientras
              se publica el reportaje completo; ver{" "}
              <span className="text-hueso/80">public/media/CREDITOS.md</span>.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
