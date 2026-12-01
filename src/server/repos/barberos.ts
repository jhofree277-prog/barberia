/** Repositorio de barberos. */
import { db } from "@/server/db";
import type { Barbero } from "@/server/tipos";

export function listarBarberos(opciones: { todos?: boolean } = {}): Barbero[] {
  const where = opciones.todos ? "" : "WHERE activo = 1";
  return db().prepare(`SELECT * FROM barberos ${where} ORDER BY orden, id`).all() as unknown as Barbero[];
}

export function obtenerBarbero(id: number): Barbero | null {
  return (db().prepare(`SELECT * FROM barberos WHERE id = ?`).get(id) as unknown as Barbero) ?? null;
}

export interface DatosBarbero {
  nombre: string;
  especialidad: string;
  descripcion: string;
  foto: string | null;
  horario_json: string | null;
  activo: boolean;
  orden: number;
}

export function crearBarbero(d: DatosBarbero): number {
  const r = db()
    .prepare(
      `INSERT INTO barberos (nombre, especialidad, descripcion, foto, horario_json, activo, orden)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.nombre, d.especialidad, d.descripcion, d.foto, d.horario_json, d.activo ? 1 : 0, d.orden);
  return Number(r.lastInsertRowid);
}

export function actualizarBarbero(id: number, d: DatosBarbero): boolean {
  const r = db()
    .prepare(
      `UPDATE barberos SET nombre = ?, especialidad = ?, descripcion = ?, foto = ?,
       horario_json = ?, activo = ?, orden = ? WHERE id = ?`,
    )
    .run(d.nombre, d.especialidad, d.descripcion, d.foto, d.horario_json, d.activo ? 1 : 0, d.orden, id);
  return r.changes > 0;
}
