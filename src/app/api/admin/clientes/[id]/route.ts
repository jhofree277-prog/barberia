import { NextResponse } from "next/server";
import { esquemaClienteAdmin } from "@/lib/esquemas";
import { actualizarCliente, obtenerCliente } from "@/server/repos/clientes";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";
import { db } from "@/server/db";
import type { CitaCompleta } from "@/server/tipos";

export async function GET(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const { id } = await contexto.params;
  const cliente = obtenerCliente(Number(id));
  if (!cliente) return NextResponse.json({ ok: false, error: "Cliente no encontrado." }, { status: 404 });

  const historial = db()
    .prepare(
      `SELECT c.*,
              cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono, cl.email AS cliente_email,
              s.nombre AS servicio_nombre, b.nombre AS barbero_nombre,
              COALESCE((SELECT SUM(p.importe_cents) FROM pagos p WHERE p.cita_id = c.id), 0) AS pagado_cents
       FROM citas c
       JOIN clientes cl ON cl.id = c.cliente_id
       JOIN servicios s ON s.id = c.servicio_id
       JOIN barberos b ON b.id = c.barbero_id
       WHERE c.cliente_id = ?
       ORDER BY c.inicio_iso DESC`,
    )
    .all(cliente.id) as unknown as CitaCompleta[];

  return NextResponse.json({ ok: true, cliente, historial });
}

export async function PATCH(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const { id } = await contexto.params;
  const parseado = esquemaClienteAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  const ok = actualizarCliente(Number(id), parseado.data);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ ok: false, error: "Cliente no encontrado." }, { status: 404 });
}
