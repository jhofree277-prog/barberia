import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { esquemaLogin } from "@/lib/esquemas";
import { autenticar, ipDe, NOMBRE_COOKIE, verificarOrigin } from "@/server/auth";
import { cuerpoJson } from "@/server/proteccion-admin";

export async function POST(request: Request) {
  if (!verificarOrigin(request)) {
    return NextResponse.json({ ok: false, error: "Origen no permitido." }, { status: 403 });
  }
  const cuerpo = await cuerpoJson(request);
  const parseado = esquemaLogin.safeParse(cuerpo);
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: "Faltan datos de acceso." }, { status: 400 });
  }
  const { usuario, password } = parseado.data;
  const resultado = autenticar(usuario, password, ipDe(request));
  if (!resultado.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          resultado.motivo === "bloqueado"
            ? "Demasiados intentos fallidos. Espera 15 minutos."
            : "Usuario o contraseña incorrectos.",
      },
      { status: 401 },
    );
  }
  const c = await cookies();
  // Secure solo cuando la petición llega por HTTPS. En revisión local por HTTP
  // (por ejemplo, IP de red) el navegador descartaría la cookie y el panel
  // rebotaría siempre al acceso.
  const protocolo = (request.headers.get("x-forwarded-proto") || new URL(request.url).protocol)
    .split(",")[0]
    .trim()
    .replace(":", "");
  c.set(NOMBRE_COOKIE, resultado.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: protocolo === "https",
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
  return NextResponse.json({ ok: true, usuario: resultado.usuario.usuario });
}
