/** Filosofía: bloque editorial con foto potente y frase propia. */
export default function Filosofia() {
  return (
    <section id="filosofia" className="grano relative mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-36">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-6">
        {/* Imagen alta, desplazada */}
        <figure data-imagen-revelar className="relative overflow-hidden lg:col-span-5 lg:-mt-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/media/filosofia-barba-1600.webp"
            srcSet="/media/filosofia-barba-800.webp 800w, /media/filosofia-barba-1600.webp 1600w"
            sizes="(max-width: 1023px) 100vw, 40vw"
            alt="Recorte de barba con tijera en blanco y negro"
            loading="lazy"
            decoding="async"
            width={1600}
            height={1067}
            className="h-[52svh] w-full object-cover grayscale lg:h-[78svh]"
            data-parallax="4"
          />
          <figcaption className="etiqueta absolute bottom-3 left-3 bg-carbon/70 px-2 py-1 text-hueso/70">
            Oficio, no improvisación
          </figcaption>
        </figure>

        {/* Texto */}
        <div className="flex flex-col justify-center lg:col-span-6 lg:col-start-7">
          <p className="etiqueta mb-8 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
            02 — Filosofía
          </p>
          <blockquote data-revelar>
            <p className="display max-w-xl text-[clamp(2.4rem,5.2vw,4.4rem)] text-hueso">
              El corte se lava al día siguiente. Lo que aguanta es la sensación de salir
              <span className="text-cemento"> exacto</span>.
            </p>
          </blockquote>
          <p data-revelar className="mt-8 max-w-md leading-relaxed text-cemento">
            Asesoría de imagen masculina, corte a tijera y máquina, contornos a navaja y
            acabado con toalla caliente. Trabajamos con cita previa para que no esperes de pie.
          </p>
          <div data-revelar className="mt-10 flex items-center gap-4 border-t borde-fino pt-6">
            <span className="h-2 w-2 bg-ascua" aria-hidden="true" />
            <p className="etiqueta">Reserva online · Confirmación por el negocio</p>
          </div>
        </div>
      </div>
    </section>
  );
}
