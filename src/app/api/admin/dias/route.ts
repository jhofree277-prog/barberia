import { NextResponse } from "next/server";
import { esquemaDiaNoLaborable } from "@/lib/esquemas";
import { crearDiaNoLaborable, listarDiasNoLaborables } from "@/server/repos/dias";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const url = new URL(request.url);
  const dias = listarDiasNoLaborables({
    desde: url.searchParams.get("desde") || undefined,
    hasta: url.searchParams.get("hasta") || undefined,
  });
  return NextResponse.json({ ok: true, dias });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaDiaNoLaborable.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const r = crearDiaNoLaborable(parseado.data.fecha, parseado.data.barberoId, parseado.data.motivo);
  return r.ok ? NextResponse.json(r, { status: 201 }) : NextResponse.json(r, { status: 409 });
}
