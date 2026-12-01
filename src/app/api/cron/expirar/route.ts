import { NextResponse } from "next/server";
import { expirarSolicitudes } from "@/server/repos/citas";

/**
 * Server-side expiration job. Call from a cron scheduler (Vercel Cron / Supabase
 * pg_cron) with CRON_SECRET as a bearer token. Runs even if the customer closed
 * the page, releasing expired holds deterministically.
 */
export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") || "";
  if (!secreto || auth !== `Bearer ${secreto}`) {
    return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });
  }
  const expiradas = expirarSolicitudes();
  return NextResponse.json({ ok: true, expiradas });
}
