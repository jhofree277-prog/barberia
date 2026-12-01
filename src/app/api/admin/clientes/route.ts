import { NextResponse } from "next/server";
import { exigirAdmin } from "@/server/proteccion-admin";
import { listarClientes } from "@/server/repos/clientes";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const q = new URL(request.url).searchParams.get("q") || undefined;
  return NextResponse.json({ ok: true, clientes: listarClientes(q) });
}
