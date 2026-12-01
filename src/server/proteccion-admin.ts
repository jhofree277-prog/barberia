/** Guardia de las rutas del panel: sesión válida + comprobación de Origin. */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { NOMBRE_COOKIE, usuarioDeToken, verificarOrigin, type UsuarioAdmin } from "@/server/auth";

export async function adminActual(): Promise<UsuarioAdmin | null> {
  const c = await cookies();
  return usuarioDeToken(c.get(NOMBRE_COOKIE)?.value);
}

export async function exigirAdmin(
  peticion: Request,
): Promise<{ usuario: UsuarioAdmin } | { rechazo: NextResponse }> {
  if (!verificarOrigin(peticion)) {
    return { rechazo: NextResponse.json({ ok: false, error: "Origen no permitido." }, { status: 403 }) };
  }
  const usuario = await adminActual();
  if (!usuario) {
    return { rechazo: NextResponse.json({ ok: false, error: "No has iniciado sesión." }, { status: 401 }) };
  }
  return { usuario };
}

export async function cuerpoJson(peticion: Request): Promise<unknown | null> {
  try {
    return await peticion.json();
  } catch {
    return null;
  }
}
