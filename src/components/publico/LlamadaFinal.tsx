/** Llamada final: cierra con la misma energía que abre el hero. */
import Link from "next/link";

export default function LlamadaFinal() {
  return (
    <section className="relative overflow-hidden border-t borde-fino">
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 items-stretch lg:grid-cols-12">
        <div className="relative min-h-[36svh] lg:col-span-5 lg:min-h-[60svh]">
          <div data-imagen-revelar className="h-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/detalle-tijeras-1600.webp"
              srcSet="/media/detalle-tijeras-800.webp 800w, /media/detalle-tijeras-1600.webp 1600w"
              sizes="(max-width: 1023px) 100vw, 40vw"
              alt="Tijeras y peine de acero inoxidable"
              loading="lazy"
              decoding="async"
              width={1600}
              height={1067}
              className="h-full w-full object-cover"
              data-parallax="5"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent to-carbon lg:to-carbon" aria-hidden="true" />
        </div>

        <div className="grano flex flex-col justify-center bg-carbon px-5 py-20 md:px-10 md:py-28 lg:col-span-7">
          <h2 data-linea className="overflow-hidden text-[clamp(3rem,7vw,6rem)] text-hueso">
            <span className="linea-inner block">La silla</span>
          </h2>
          <h2 data-linea className="overflow-hidden text-[clamp(3rem,7vw,6rem)] text-hueso">
            <span className="linea-inner block">está lista</span>
          </h2>
          <p data-revelar className="mt-6 max-w-md leading-relaxed text-cemento">
            Elige servicio, barbero y hora en menos de un minuto. Te confirmamos la cita
            con tu código de reserva.
          </p>
          <div data-revelar className="mt-10">
            <Link
              href="/reservar"
              className="inline-block bg-ascua px-10 py-5 text-sm font-semibold uppercase tracking-[0.22em] text-carbon transition-colors hover:bg-ascua-2"
            >
              Reservar cita
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
