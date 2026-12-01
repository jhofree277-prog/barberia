/** Días no laborables (globales o de un barbero concreto). */
import { db } from "@/server/db";
import type { DiaNoLaborable } from "@/server/tipos";

export function listarDiasNoLaborables(opciones: { desde?: string; hasta?: string } = {}): DiaNoLaborable[] {
  const filtros: string[] = [];
  const params: (string | number)[] = [];
  if (opciones.desde) {
    filtros.push("fecha >= ?");
    params.push(opciones.desde);
  }
  if (opciones.hasta) {
    filtros.push("fecha <= ?");
    params.push(opciones.hasta);
  }
  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";
  return db()
    .prepare(`SELECT * FROM dias_no_laborables ${where} ORDER BY fecha`)
    .all(...params) as unknown as DiaNoLaborable[];
}

export function crearDiaNoLaborable(fecha: string, barberoId: number | null, motivo: string | null): { ok: boolean; id?: number; error?: string } {
  try {
    const r = db()
      .prepare(`INSERT INTO dias_no_laborables (fecha, barbero_id, motivo) VALUES (?, ?, ?)`)
      .run(fecha, barberoId, motivo?.trim() || null);
    return { ok: true, id: Number(r.lastInsertRowid) };
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { ok: false, error: "Ese día ya estaba marcado." };
    throw e;
  }
}

export function borrarDiaNoLaborable(id: number): boolean {
  return db().prepare(`DELETE FROM dias_no_laborables WHERE id = ?`).run(id).changes > 0;
}
