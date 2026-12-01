import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { destruirSesion, NOMBRE_COOKIE } from "@/server/auth";

export async function POST() {
  const c = await cookies();
  const token = c.get(NOMBRE_COOKIE)?.value;
  if (token) destruirSesion(token);
  c.delete(NOMBRE_COOKIE);
  return NextResponse.json({ ok: true });
}
