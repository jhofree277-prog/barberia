import { NextResponse } from "next/server";
import { esquemaServicioAdmin } from "@/lib/esquemas";
import { crearServicio, listarServicios } from "@/server/repos/servicios";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  return NextResponse.json({ ok: true, servicios: listarServicios({ todos: true }) });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaServicioAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const id = crearServicio(parseado.data);
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
