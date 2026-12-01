import { NextResponse } from "next/server";
import { obtenerServicio } from "@/server/repos/servicios";
import { listarBarberos } from "@/server/repos/barberos";
import { slotsDisponibles } from "@/server/agenda";
import { obtenerAjustesReserva } from "@/server/repos/ajustes";
import { esFechaISO } from "@/server/utilidades/fechas";

/** Franjas libres para una fecha/servicio/barbero. Todo calculado en servidor. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const fecha = url.searchParams.get("fecha") || "";
  const servicioId = Number(url.searchParams.get("servicioId"));
  const barberoParam = url.searchParams.get("barberoId");
  const barberoId = barberoParam && barberoParam !== "any" ? Number(barberoParam) : null;

  if (!esFechaISO(fecha)) {
    return NextResponse.json({ ok: false, error: "Fecha no válida." }, { status: 400 });
  }
  const servicio = obtenerServicio(servicioId);
  if (!servicio || !servicio.activo) {
    return NextResponse.json({ ok: false, error: "Servicio no disponible." }, { status: 400 });
  }
  if (barberoId && !listarBarberos().some((b) => b.id === barberoId)) {
    return NextResponse.json({ ok: false, error: "Barbero no disponible." }, { status: 400 });
  }

  const slots = slotsDisponibles({ fecha, duracionMin: servicio.duracion_min, barberoId });
  const porBarbero = barberoId
    ? []
    : listarBarberos().map((b) => ({
        id: b.id,
        slots: slotsDisponibles({ fecha, duracionMin: servicio.duracion_min, barberoId: b.id }),
      }));

  return NextResponse.json({ ok: true, slots, porBarbero, ajustes: obtenerAjustesReserva() });
}
