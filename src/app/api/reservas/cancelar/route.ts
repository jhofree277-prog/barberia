import { NextResponse } from "next/server";
import { cancelarCitaPorToken } from "@/server/repos/citas";
import { limitar } from "@/server/limites";
import { ipDe } from "@/server/auth";

/** Customer cancels using an opaque manage token (never another customer's code). */
export async function GET(request: Request) {
  if (!limitar(ipDe(request))) {
    return NextResponse.json({ ok: false, error: "Demasiadas solicitudes." }, { status: 429 });
  }
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const result = cancelarCitaPorToken(token);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.redirect(new URL("/?cancelada=1", request.url), 303);
}
