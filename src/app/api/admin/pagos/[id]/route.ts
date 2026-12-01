import { NextResponse } from "next/server";
import { borrarPago } from "@/server/repos/pagos";
import { exigirAdmin } from "@/server/proteccion-admin";

export async function DELETE(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const { id } = await contexto.params;
  const ok = borrarPago(Number(id));
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: "No encontrado." }, { status: 404 });
}
