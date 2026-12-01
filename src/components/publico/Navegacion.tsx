"use client";

/** Navegación principal: barra fija + menú móvil a pantalla completa. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { negocio } from "@/config/negocio";
import type { AjustesNegocio } from "@/server/tipos";

const ENLACES = [
  { href: "#servicios", texto: "Servicios" },
  { href: "#local", texto: "Local" },
];

export default function Navegacion({ config }: { config?: AjustesNegocio }) {
  const [abierto, setAbierto] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const alScroll = () => setScrolled(window.scrollY > 48);
    alScroll();
    window.addEventListener("scroll", alScroll, { passive: true });
    return () => window.removeEventListener("scroll", alScroll);
  }, []);

  useEffect(() => {
    const alTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("keydown", alTeclar);
    document.body.style.overflow = abierto ? "hidden" : "";
    return () => {
      document.removeEventListener("keydown", alTeclar);
      document.body.style.overflow = "";
    };
  }, [abierto]);

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ascua focus:px-4 focus:py-2 focus:text-carbon"
      >
        Saltar al contenido
      </a>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          scrolled || abierto ? "border-b borde-fino bg-carbon/92 backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 md:h-20 md:px-10">
          <Link href="/" className="group flex items-center" aria-label={`${negocio.nombreLargo}, inicio`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={config?.logoUrl || negocio.logo}
              alt={negocio.nombre}
              width={negocio.logoAncho}
              height={negocio.logoAlto}
              className="h-[1.6rem] w-auto transition-transform duration-300 group-hover:scale-[1.04] md:h-[2.1rem]"
            />
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-8 lg:flex">
            {ENLACES.map((e) => (
              <a
                key={e.href}
                href={e.href}
                className="etiqueta text-hueso/80 transition-colors hover:text-hueso"
              >
                {e.texto}
              </a>
            ))}
            <Link
              href="/reservar"
              className="border border-hueso/25 bg-ascua px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-carbon transition-colors hover:bg-ascua-2"
            >
              Reservar cita
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            aria-expanded={abierto}
            aria-controls="menu-movil"
            className="flex h-11 w-11 items-center justify-center text-hueso lg:hidden"
          >
            {abierto ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            <span className="sr-only">{abierto ? "Cerrar menú" : "Abrir menú"}</span>
          </button>
        </div>
      </header>

      {/* Menú móvil */}
      <div
        id="menu-movil"
        className={`${abierto ? "flex" : "hidden"} fixed inset-0 z-40 flex-col justify-between bg-carbon px-6 pb-10 pt-24 lg:hidden`}
      >
        <nav aria-label="Menú móvil" className="flex flex-col gap-2">
          {ENLACES.map((e, i) => (
            <a
              key={e.href}
              href={e.href}
              onClick={() => setAbierto(false)}
              className="display border-b borde-fino py-4 text-5xl text-hueso"
            >
              <span className="etiqueta mr-4 align-middle text-cemento">{String(i + 1).padStart(2, "0")}</span>
              {e.texto}
            </a>
          ))}
        </nav>
        <Link
          href="/reservar"
          onClick={() => setAbierto(false)}
          className="mt-8 block bg-ascua px-6 py-4 text-center text-sm font-semibold uppercase tracking-[0.2em] text-carbon"
        >
          Reservar cita
        </Link>
      </div>
    </>
  );
}
