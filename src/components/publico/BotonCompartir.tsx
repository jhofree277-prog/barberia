"use client";

/** Compartir la ubicación con la API nativa del sistema (si existe). */
import { Share2 } from "lucide-react";

export default function BotonCompartir({ titulo, texto, disponible }: { titulo: string; texto: string; disponible: boolean }) {
  const compartir = () => {
    if (typeof navigator !== "undefined" && navigator.share && disponible) {
      navigator.share({ title: titulo, text: texto, url: window.location.href }).catch(() => {});
    }
  };

  return (
    <button
      type="button"
      disabled={!disponible}
      onClick={compartir}
      className="inline-flex items-center gap-2 border border-hueso/25 px-5 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-hueso transition-colors hover:bg-hueso hover:text-carbon disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-hueso"
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
      Compartir ubicación
    </button>
  );
}
