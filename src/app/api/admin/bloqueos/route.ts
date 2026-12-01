import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";
import { z } from "zod";

const esquema = z.object({
  barberoId: z.coerce.number().int().positive().nullable().default(null),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  desde: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  hasta: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  motivo: z.string().trim().max(200).default(""),
});

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const filas = db().prepare(`SELECT * FROM bloqueos ORDER BY fecha, desde`).all();
  return NextResponse.json({ ok: true, bloqueos: filas });
}

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const p = esquema.safeParse(await cuerpoJson(request));
  if (!p.success) return NextResponse.json({ ok: false, error: p.error.issues[0]?.message }, { status: 400 });
  const d = p.data;
  if (d.desde >= d.hasta) return NextResponse.json({ ok: false, error: "Rango no válido." }, { status: 400 });
  db()
    .prepare(`INSERT INTO bloqueos (barbero_id, fecha, desde, hasta, motivo) VALUES (?, ?, ?, ?, ?)`)
    .run(d.barberoId, d.fecha, d.desde, d.hasta, d.motivo || null);
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return NextResponse.json({ ok: false, error: "ID no válido." }, { status: 400 });
  db().prepare(`DELETE FROM bloqueos WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}
