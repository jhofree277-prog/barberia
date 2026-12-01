"use client";

/** Hero editorial: nombre protagonista, imagen a sangre y llamada a reservar.
 * La reserva es usable desde el primer instante: el CTA no espera animaciones. */
import { useEffect, useRef } from "react";
import Link from "next/link";
import { negocio } from "@/config/negocio";
import type { AjustesNegocio } from "@/server/tipos";

export default function Hero({ config }: { config?: AjustesNegocio }) {
  const figura = useRef<HTMLDivElement>(null);

  // Movimiento sutil con el cursor (solo escritorio, sin movimiento reducido)
  useEffect(() => {
    const el = figura.current;
    if (!el) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const alMover = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 10;
      const y = (e.clientY / window.innerHeight - 0.5) * 10;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
    };
    window.addEventListener("mousemove", alMover, { passive: true });
    return () => window.removeEventListener("mousemove", alMover);
  }, []);

  const direccion = config?.address || negocio.ubicacion.direccion || "Calle Bolívar #235";
  const referencia = config?.addressReference || negocio.ubicacion.nota || "Frente a la Catedral de la Plaza de Armas";
  const ciudad = config?.city || negocio.ubicacion.ciudad || "Ica";
  const whatsappNumero = (config?.whatsappNumber || negocio.contacto.whatsapp).replace(/[^\d]/g, "") || "51958357436";
  const whatsappTexto = negocio.contacto.telefono || "+51 958 357 436";

  return (
    <section className="relative min-h-[100svh] overflow-hidden pt-16 md:pt-20">
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-0 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-12">
        {/* Columna de texto */}
        <div className="relative z-10 flex flex-col justify-center px-5 py-14 md:px-10 lg:col-span-6 lg:py-20 xl:col-span-5">
          <p className="etiqueta mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
            {direccion} · {ciudad}
          </p>

          <h1 className="display text-[clamp(3.4rem,13vw,9rem)] text-hueso">
            <span data-linea className="block overflow-hidden">
              <span className="linea-inner block">LEGENDS</span>
            </span>
            <span data-linea className="block overflow-hidden">
              <span className="linea-inner block text-oro">BARBERSHOP</span>
            </span>
          </h1>

          <p data-revelar className="mt-6 max-w-sm text-lg leading-relaxed text-cemento md:text-xl">
            {negocio.lema} {referencia}.
          </p>

          <div data-revelar className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/reservar"
              className="bg-ascua px-8 py-4 text-sm font-semibold uppercase tracking-[0.2em] text-carbon transition-colors hover:bg-ascua-2"
            >
              Reservar cita
            </Link>
          </div>

          <dl data-revelar className="mt-14 flex flex-wrap gap-x-10 gap-y-6 border-t borde-fino pt-6">
            <div>
              <dt className="etiqueta">Dónde</dt>
              <dd className="mt-1 text-sm text-hueso/90">{direccion}, {ciudad}</dd>
              <dd className="mt-1 text-xs text-cemento-2">{referencia}</dd>
            </div>
            <div>
              <dt className="etiqueta">Reserva</dt>
              <dd className="mt-1 text-sm text-hueso/90">Online · confirmación del negocio</dd>
            </div>
            <div>
              <dt className="etiqueta">WhatsApp</dt>
              <dd className="mt-1 text-sm">
                <a
                  href={`https://wa.me/${whatsappNumero}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-oro underline-offset-4 hover:underline"
                >
                  {whatsappTexto}
                </a>
              </dd>
            </div>
          </dl>
        </div>

        {/* Imagen editorial */}
        <div className="relative lg:col-span-6 xl:col-span-7">
          <div
            ref={figura}
            data-imagen-revelar
            className="relative h-[62svh] overflow-hidden lg:h-full"
            style={{ ["--mx" as string]: "0px", ["--my" as string]: "0px" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/hero-navaja-1600.webp"
              alt="Barbero trabajando con navaja"
              fetchPriority="high"
              width={1600}
              height={1067}
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out"
              style={{ transform: "translate(var(--mx, 0), var(--my, 0)) scale(1.06)" }}
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-carbon via-carbon/10 to-transparent lg:via-transparent"
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-carbon via-transparent to-transparent lg:bg-none" aria-hidden="true" />
            {/* Velo superior: mantiene legible la cabecera sobre la foto. */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-carbon/80 to-transparent" aria-hidden="true" />
          </div>

          {/* Indicador de scroll */}
          <div className="scroll-indicador absolute bottom-6 left-5 hidden items-center gap-3 lg:flex" aria-hidden="true">
            <span className="block h-10 w-px bg-hueso/50" />
            <span className="etiqueta text-hueso/60">Scroll</span>
          </div>
        </div>
      </div>
    </section>
  );
}
