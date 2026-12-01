/** Repositorio de clientes. */
import { db } from "@/server/db";
import type { Cliente } from "@/server/tipos";

export function listarClientes(busqueda?: string): (Cliente & { citas: number; ultimo_iso: string | null })[] {
  const b = busqueda?.trim() ? `%${busqueda.trim()}%` : null;
  if (b) {
    return db()
      .prepare(
        `SELECT cl.*,
                (SELECT COUNT(*) FROM citas c WHERE c.cliente_id = cl.id) AS citas,
                (SELECT MAX(c.inicio_iso) FROM citas c WHERE c.cliente_id = cl.id) AS ultimo_iso
         FROM clientes cl
         WHERE cl.nombre LIKE ? OR cl.telefono LIKE ? OR cl.email LIKE ?
         ORDER BY cl.nombre`,
      )
      .all(b, b, b) as unknown as (Cliente & { citas: number; ultimo_iso: string | null })[];
  }
  return db()
    .prepare(
      `SELECT cl.*,
              (SELECT COUNT(*) FROM citas c WHERE c.cliente_id = cl.id) AS citas,
              (SELECT MAX(c.inicio_iso) FROM citas c WHERE c.cliente_id = cl.id) AS ultimo_iso
       FROM clientes cl ORDER BY cl.nombre`,
    )
    .all() as unknown as (Cliente & { citas: number; ultimo_iso: string | null })[];
}

export function obtenerCliente(id: number): Cliente | null {
  return (db().prepare(`SELECT * FROM clientes WHERE id = ?`).get(id) as unknown as Cliente) ?? null;
}

export function actualizarCliente(id: number, cambios: { nombre?: string; email?: string | null; notas?: string | null }): boolean {
  const r = db()
    .prepare(`UPDATE clientes SET nombre = COALESCE(?, nombre), email = ?, notas = ? WHERE id = ?`)
    .run(cambios.nombre ?? null, cambios.email ?? null, cambios.notas ?? null, id);
  return r.changes > 0;
}
