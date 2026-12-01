import { NextResponse } from "next/server";
import { esquemaCitaAdmin } from "@/lib/esquemas";
import { crearCitaAdmin, listarCitas } from "@/server/repos/citas";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";
import { combinar, hoyISO, sumarDias } from "@/server/utilidades/fechas";
import type { EstadoCita } from "@/server/tipos";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") || combinar(hoyISO(), "00:00");
  const hasta = url.searchParams.get("hasta") || combinar(sumarDias(hoyISO(), 7), "23:59");
  const estado = url.searchParams.get("estado") as EstadoCita | null;
  const barberoId = url.searchParams.get("barbero");
  const busqueda = url.searchParams.get("q") || undefined;

  const citas = listarCitas({
    desde,
    hasta,
    estado:
      estado &&
      [
        "pendiente_cliente",
        "pendiente_admin",
        "confirmada",
        "rechazada",
        "cancelada",
        "atendida",
        "no_show",
        "expirada",
      ].includes(estado)
        ? (estado as EstadoCita)
        : undefined,
    barberoId: barberoId ? Number(barberoId) : undefined,
    busqueda,
  });
  return NextResponse.json({ ok: true, citas });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  const parseado = esquemaCitaAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json(
      { ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." },
      { status: 400 },
    );
  }
  const d = parseado.data;
  const resultado = crearCitaAdmin({
    servicioId: d.servicioId,
    barberoId: d.barberoId,
    inicioISO: d.inicioISO,
    clienteNombre: d.clienteNombre,
    clienteTelefono: d.clienteTelefono,
    clienteEmail: d.clienteEmail || null,
    notas: d.notas || null,
    estado: d.estado,
  });
  if (!resultado.ok) {
    return NextResponse.json(resultado, { status: resultado.error.includes("solapa") ? 409 : 422 });
  }
  return NextResponse.json(resultado, { status: 201 });
}
