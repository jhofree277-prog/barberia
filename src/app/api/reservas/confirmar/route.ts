import { NextResponse } from "next/server";
import { confirmarCitaPorToken, expirarSolicitudes } from "@/server/repos/citas";
import { limitar } from "@/server/limites";
import { ipDe } from "@/server/auth";

/** Customer confirms attendance using the one-time token sent by WhatsApp. */
export async function GET(request: Request) {
  if (!limitar(ipDe(request))) {
    return NextResponse.json({ ok: false, error: "Demasiadas solicitudes." }, { status: 429 });
  }
  expirarSolicitudes();
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const result = confirmarCitaPorToken(token);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.redirect(new URL(`/reserva/${result.cita?.codigo}?confirmada=1`, request.url), 303);
}
