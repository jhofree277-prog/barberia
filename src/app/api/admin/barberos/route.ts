import { NextResponse } from "next/server";
import { esquemaBarberoAdmin } from "@/lib/esquemas";
import { crearBarbero, listarBarberos } from "@/server/repos/barberos";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  return NextResponse.json({ ok: true, barberos: listarBarberos({ todos: true }) });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaBarberoAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const id = crearBarbero(parseado.data);
  return NextResponse.json({ ok: true, id }, { status: 201 });
}
