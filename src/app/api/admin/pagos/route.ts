import { NextResponse } from "next/server";
import { esquemaPagoAdmin } from "@/lib/esquemas";
import { listarPagos, registrarPago } from "@/server/repos/pagos";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const url = new URL(request.url);
  const cita = url.searchParams.get("cita");
  const pagos = listarPagos({
    citaId: cita ? Number(cita) : undefined,
    desde: url.searchParams.get("desde") || undefined,
    hasta: url.searchParams.get("hasta") || undefined,
  });
  return NextResponse.json({ ok: true, pagos });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaPagoAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const r = registrarPago({
    citaId: parseado.data.citaId,
    importeCents: parseado.data.importeCents,
    metodo: parseado.data.metodo,
    fechaISO: parseado.data.fechaISO,
    nota: parseado.data.nota || null,
  });
  return r.ok ? NextResponse.json(r, { status: 201 }) : NextResponse.json(r, { status: 422 });
}
