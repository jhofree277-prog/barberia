import { NextResponse } from "next/server";
import { esquemaPerfilAdmin } from "@/lib/esquemas";
import { cambiarPassword } from "@/server/auth";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function PATCH(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaPerfilAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const r = cambiarPassword(guardia.usuario.id, parseado.data.passwordActual, parseado.data.passwordNueva);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json(r, { status: 422 });
}
