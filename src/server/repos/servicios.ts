/** Repositorio de servicios. */
import { db } from "@/server/db";
import type { Servicio } from "@/server/tipos";

export function listarServicios(opciones: { todos?: boolean } = {}): Servicio[] {
  const where = opciones.todos ? "" : "WHERE activo = 1";
  return db()
    .prepare(`SELECT * FROM servicios ${where} ORDER BY orden, id`)
    .all() as unknown as Servicio[];
}

export function obtenerServicio(id: number): Servicio | null {
  return (db().prepare(`SELECT * FROM servicios WHERE id = ?`).get(id) as unknown as Servicio) ?? null;
}

export interface DatosServicio {
  nombre: string;
  descripcion: string;
  duracion_min: number;
  precio_cents: number;
  categoria: string;
  activo: boolean;
  orden: number;
}

export function crearServicio(d: DatosServicio): number {
  const r = db()
    .prepare(
      `INSERT INTO servicios (nombre, descripcion, duracion_min, precio_cents, categoria, activo, orden)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.nombre, d.descripcion, d.duracion_min, d.precio_cents, d.categoria, d.activo ? 1 : 0, d.orden);
  return Number(r.lastInsertRowid);
}

export function actualizarServicio(id: number, d: DatosServicio): boolean {
  const r = db()
    .prepare(
      `UPDATE servicios SET nombre = ?, descripcion = ?, duracion_min = ?, precio_cents = ?,
       categoria = ?, activo = ?, orden = ? WHERE id = ?`,
    )
    .run(d.nombre, d.descripcion, d.duracion_min, d.precio_cents, d.categoria, d.activo ? 1 : 0, d.orden, id);
  return r.changes > 0;
}
