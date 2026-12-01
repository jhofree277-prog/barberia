"use client";

/** Galería editorial: composición irregular, filtros y visor ampliado con teclado. */
import { useCallback, useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { CATEGORIAS, GALERIA, srcFoto, type CategoriaGaleria } from "@/config/galeria";

/** Patrón irregular de 12 columnas (diseño asimétrico deliberado). */
const PATRON: { col: string; alto: string }[] = [
  { col: "sm:col-span-7", alto: "aspect-[4/3]" },
  { col: "sm:col-span-5", alto: "aspect-[3/4]" },
  { col: "sm:col-span-4", alto: "aspect-[3/4]" },
  { col: "sm:col-span-8", alto: "aspect-[16/9]" },
  { col: "sm:col-span-6", alto: "aspect-square" },
  { col: "sm:col-span-6", alto: "aspect-[4/5]" },
];

export default function Galeria() {
  const [filtro, setFiltro] = useState<CategoriaGaleria | "todos">("todos");
  const [abierta, setAbierta] = useState<number | null>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);

  const visibles = GALERIA.filter((f) => filtro === "todos" || f.categoria === filtro);

  const cerrar = useCallback(() => setAbierta(null), []);
  const mover = useCallback((paso: number) => {
    setAbierta((actual) => {
      if (actual === null) return actual;
      const lista = GALERIA.filter((f) => filtro === "todos" || f.categoria === filtro);
      const i = lista.findIndex((f) => f.slug === GALERIA[actual].slug);
      return (i + paso + lista.length) % lista.length;
    });
  }, [filtro]);

  useEffect(() => {
    if (abierta === null) return;
    botonCerrar.current?.focus();
    const alTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight") mover(1);
      if (e.key === "ArrowLeft") mover(-1);
    };
    document.addEventListener("keydown", alTeclar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alTeclar);
      document.body.style.overflow = "";
    };
  }, [abierta, cerrar, mover]);

  const fotoAbierta = abierta !== null ? GALERIA.filter((f) => filtro === "todos" || f.categoria === filtro)[abierta] : null;

  return (
    <section id="galeria" className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-36">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="etiqueta mb-6 flex items-center gap-3">
            <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
            03 — Galería
          </p>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
            <span className="linea-inner block">Trabajo real,</span>
          </h2>
          <h2 data-linea className="overflow-hidden text-[clamp(2.8rem,6vw,5rem)] text-hueso">
            <span className="linea-inner block">sin filtros.</span>
          </h2>
        </div>
        <div role="group" aria-label="Filtrar galería" className="flex flex-wrap gap-2">
          {CATEGORIAS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setFiltro(c.id);
                setAbierta(null);
              }}
              aria-pressed={filtro === c.id}
              className={`border px-4 py-2 text-[0.7rem] font-semibold uppercase tracking-[0.18em] transition-colors ${
                filtro === c.id
                  ? "border-ascua bg-ascua text-carbon"
                  : "border-hueso/20 text-cemento hover:border-hueso/60 hover:text-hueso"
              }`}
            >
              {c.texto}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        {visibles.map((f, i) => {
          const patron = PATRON[i % PATRON.length];
          return (
            <li key={f.slug} data-revelar className={patron.col}>
              <button
                type="button"
                onClick={() => setAbierta(i)}
                className="group block w-full overflow-hidden"
                aria-label={`Ampliar: ${f.alt}`}
              >
                <div data-imagen-revelar className="overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={srcFoto(f.slug, 800)}
                    srcSet={`${srcFoto(f.slug, 800)} 800w, ${srcFoto(f.slug, 1600)} 1600w`}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    alt={f.alt}
                    loading="lazy"
                    decoding="async"
                    width={800}
                    height={800}
                    className={`w-full object-cover grayscale-[35%] transition-all duration-500 group-hover:scale-[1.03] group-hover:grayscale-0 ${patron.alto}`}
                  />
                </div>
                <span className="etiqueta mt-2 block text-left text-cemento-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {f.alt}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {visibles.length === 0 ? (
        <p className="mt-10 border border-dashed border-cemento-2/70 p-8 text-center text-sm text-cemento">
          No hay fotos en esta categoría todavía.
        </p>
      ) : null}

      {/* Visor ampliado */}
      {fotoAbierta ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={fotoAbierta.alt}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-carbon/96 p-4"
          onClick={cerrar}
        >
          <button
            ref={botonCerrar}
            type="button"
            onClick={cerrar}
            className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center text-hueso hover:text-ascua"
            aria-label="Cerrar visor"
          >
            <X aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); mover(-1); }}
            className="absolute left-2 z-10 flex h-12 w-12 items-center justify-center text-hueso/70 hover:text-hueso md:left-8"
            aria-label="Foto anterior"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); mover(1); }}
            className="absolute right-2 z-10 flex h-12 w-12 items-center justify-center text-hueso/70 hover:text-hueso md:right-8"
            aria-label="Foto siguiente"
          >
            <ChevronRight aria-hidden="true" />
          </button>
          <figure className="max-h-full" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={srcFoto(fotoAbierta.slug, 1600)}
              alt={fotoAbierta.alt}
              className="max-h-[82svh] w-auto max-w-full object-contain"
            />
            <figcaption className="etiqueta mt-4 text-center text-hueso/70">
              {fotoAbierta.alt} · usa ← → y Esc
            </figcaption>
          </figure>
        </div>
      ) : null}
    </section>
  );
}
