"use client";

/** Cursor personalizado discreto: solo escritorio con puntero fino y sin
 * movimiento reducido. No bloquea el clic ni la accesibilidad (los píxeles
 * siguen siendo del navegador; el nuestro es solo un anillo decorativo). */
import { useEffect, useRef } from "react";
import gsap from "gsap";

export default function Cursor() {
  const anillo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fino = window.matchMedia("(pointer: fine)").matches;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fino || reducido) return;

    const el = anillo.current;
    if (!el) return;
    document.documentElement.classList.add("cursor-propio");
    gsap.set(el, { opacity: 0 });

    const moverX = gsap.quickTo(el, "x", { duration: 0.28, ease: "power3.out" });
    const moverY = gsap.quickTo(el, "y", { duration: 0.28, ease: "power3.out" });

    const alMover = (e: MouseEvent) => {
      moverX(e.clientX);
      moverY(e.clientY);
      gsap.to(el, { opacity: 1, duration: 0.2, overwrite: "auto" });
    };
    const alEntrar = (e: MouseEvent) => {
      const objetivo = e.target as HTMLElement | null;
      const interactivo = objetivo?.closest("a, button, [role='button'], input, textarea, select, summary");
      gsap.to(el, { scale: interactivo ? 1.8 : 1, duration: 0.25, overwrite: "auto" });
    };
    const alSalir = () => gsap.to(el, { opacity: 0, duration: 0.3 });

    window.addEventListener("mousemove", alMover, { passive: true });
    window.addEventListener("mouseover", alEntrar, { passive: true });
    document.addEventListener("mouseleave", alSalir);
    return () => {
      document.documentElement.classList.remove("cursor-propio");
      window.removeEventListener("mousemove", alMover);
      window.removeEventListener("mouseover", alEntrar);
      document.removeEventListener("mouseleave", alSalir);
    };
  }, []);

  return (
    <div
      ref={anillo}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[9999] -ml-1.5 -mt-1.5 hidden h-3 w-3 rounded-full border border-hueso/70 lg:block"
    />
  );
}
