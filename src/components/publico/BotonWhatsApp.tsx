"use client";

/** Botón de WhatsApp: elegante y discreto. No aparece si el número está vacío. */
import { useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { negocio } from "@/config/negocio";
import type { AjustesNegocio } from "@/server/tipos";

export default function BotonWhatsApp({ config }: { config?: AjustesNegocio }) {
  const [cerrado, setCerrado] = useState(false);
  const numero = (config?.whatsappNumber || negocio.contacto.whatsapp).replace(/[^\d]/g, "");
  if (!numero || cerrado) return null;

  const mensaje = encodeURIComponent(
    `Hola ${negocio.nombre}, quisiera consultar disponibilidad para una cita. Vengo de su web.`,
  );

  return (
    <div className="fixed bottom-4 right-4 z-[80] flex items-center gap-2 md:bottom-6 md:right-6">
      <button
        type="button"
        onClick={() => setCerrado(true)}
        aria-label="Ocultar botón de WhatsApp"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-carbon-3 text-cemento transition-colors hover:text-hueso"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <a
        href={`https://wa.me/${numero}?text=${mensaje}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-14 items-center gap-3 border border-hueso/15 bg-carbon-3 px-4 text-hueso shadow-lg transition-colors hover:border-ascua"
      >
        <MessageCircle className="h-5 w-5 text-ascua" aria-hidden="true" />
        <span className="text-[0.72rem] font-semibold uppercase tracking-[0.18em]">
          WhatsApp · {negocio.contacto.telefono || "+51 958 357 436"}
        </span>
      </a>
    </div>
  );
}
