import { NextResponse } from "next/server";
import { exigirAdmin } from "@/server/proteccion-admin";
import { estadisticas } from "@/server/repos/estadisticas";
import { resumenIngresos } from "@/server/repos/pagos";
import { combinar, hoyISO, sumarDias } from "@/server/utilidades/fechas";
import type { EstadoCita } from "@/server/tipos";

/** Todos los estados vigentes, con cero por defecto para no inventar cifras. */
const ESTADOS: EstadoCita[] = [
  "pendiente_cliente",
  "pendiente_admin",
  "confirmada",
  "rechazada",
  "cancelada",
  "atendida",
  "no_show",
  "expirada",
];

/** Compatibilidad con bases de datos que aún guardan estados anteriores. */
const LEGADO: Record<string, EstadoCita> = {
  pendiente: "pendiente_cliente",
  completada: "atendida",
};

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") || combinar(sumarDias(hoyISO(), -30), "00:00");
  const hasta = url.searchParams.get("hasta") || combinar(sumarDias(hoyISO(), 1), "00:00");

  const crudas = estadisticas(desde, hasta);
  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0])) as Record<EstadoCita, number>;
  for (const [estado, n] of Object.entries(crudas.porEstado)) {
    const normalizado = LEGADO[estado] ?? (ESTADOS.includes(estado as EstadoCita) ? (estado as EstadoCita) : null);
    if (normalizado) porEstado[normalizado] += n;
  }

  return NextResponse.json({
    ok: true,
    desde,
    hasta,
    estadisticas: { ...crudas, porEstado },
    porEstado,
    ingresos: resumenIngresos(desde, hasta),
  });
}
