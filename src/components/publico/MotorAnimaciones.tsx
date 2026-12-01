"use client";

/**
 * Motor de animaciones: GSAP + ScrollTrigger.
 * El contenido ya está visible por defecto; este módulo solo lo mueve.
 * Si algo falla, `__legendsAnim` nunca se levanta y el script del layout
 * retira la clase `anim` (que era la única que ocultaba algo).
 */
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

declare global {
  interface Window {
    __legendsAnim?: boolean;
  }
}

export default function MotorAnimaciones() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      gsap.registerPlugin(ScrollTrigger);
      window.__legendsAnim = true;

      const ctx = gsap.context(() => {
        // Revelado genérico de bloques
        gsap.utils.toArray<HTMLElement>("[data-revelar]").forEach((el) => {
          gsap.to(el, {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
        });

        // Titulares por líneas (máscara + desplazamiento)
        gsap.utils.toArray<HTMLElement>("[data-linea]").forEach((contenedor, i) => {
          const interno = contenedor.querySelector<HTMLElement>(".linea-inner");
          if (!interno) return;
          gsap.to(interno, {
            y: "0%",
            duration: 1,
            delay: 0.08 * i,
            ease: "power4.out",
            scrollTrigger: { trigger: contenedor, start: "top 92%", once: true },
          });
        });

        // Reveal de imágenes con máscara
        gsap.utils.toArray<HTMLElement>("[data-imagen-revelar]").forEach((el) => {
          gsap.to(el, {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 1.1,
            ease: "power3.inOut",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          });
        });

        // Parallax sutil (solo pantalla ancha)
        if (window.innerWidth >= 1024) {
          gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
            const intensidad = Number(el.dataset.parallax) || 6;
            gsap.fromTo(
              el,
              { yPercent: -intensidad },
              {
                yPercent: intensidad,
                ease: "none",
                scrollTrigger: { trigger: el.parentElement || el, start: "top bottom", end: "bottom top", scrub: 0.6 },
              },
            );
          });
        }
      });

      ScrollTrigger.refresh();
      return () => ctx.revert();
    } catch (e) {
      console.warn("[LEGENDS BARBERSHOP] Animaciones no disponibles:", e);
      window.__legendsAnim = false;
      document.documentElement.classList.remove("anim");
    }
  }, []);

  return null;
}
