import { NextResponse } from "next/server";
import { esquemaServicioAdmin } from "@/lib/esquemas";
import { actualizarServicio } from "@/server/repos/servicios";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function PATCH(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const { id } = await contexto.params;
  const parseado = esquemaServicioAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const ok = actualizarServicio(Number(id), parseado.data);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: "Servicio no encontrado." }, { status: 404 });
}
