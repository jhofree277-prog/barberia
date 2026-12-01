/**
 * Pagos. Regla de negocio: los ingresos se calculan SOLO desde pagos
 * registrados. Las citas pendientes se muestran como "por cobrar" aparte.
 */
import { db } from "@/server/db";
import { datetimeLocal } from "@/server/utilidades/fechas";
import type { MetodoPago, Pago } from "@/server/tipos";

const METODOS: MetodoPago[] = ["efectivo", "tarjeta", "yape", "plin", "otro"];

export function pagosDeCita(citaId: number): Pago[] {
  return db().prepare(`SELECT * FROM pagos WHERE cita_id = ? ORDER BY fecha_iso, id`).all(citaId) as unknown as Pago[];
}

export function totalPagado(citaId: number): number {
  const fila = db()
    .prepare(`SELECT COALESCE(SUM(importe_cents), 0) AS total FROM pagos WHERE cita_id = ?`)
    .get(citaId) as { total: number };
  return fila.total;
}

export type ResultadoPago = { ok: true; id: number } | { ok: false; error: string };

export function registrarPago(datos: {
  citaId: number;
  importeCents: number;
  metodo: MetodoPago;
  fechaISO: string;
  nota?: string | null;
}): ResultadoPago {
  const cita = db().prepare(`SELECT id, estado FROM citas WHERE id = ?`).get(datos.citaId) as
    | { id: number; estado: string }
    | undefined;
  if (!cita) return { ok: false, error: "Cita no encontrada." };
  if (cita.estado === "cancelada") return { ok: false, error: "No se puede registrar un pago en una cita cancelada." };
  if (!METODOS.includes(datos.metodo)) return { ok: false, error: "Método de pago no válido." };
  if (!Number.isInteger(datos.importeCents) || datos.importeCents <= 0) {
    return { ok: false, error: "El importe debe ser mayor que cero." };
  }
  const r = db()
    .prepare(
      `INSERT INTO pagos (cita_id, importe_cents, metodo, fecha_iso, nota, creado_iso)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      datos.citaId,
      datos.importeCents,
      datos.metodo,
      datos.fechaISO,
      datos.nota?.trim() || null,
      datetimeLocal(new Date()),
    );
  return { ok: true, id: Number(r.lastInsertRowid) };
}

export function borrarPago(id: number): boolean {
  return db().prepare(`DELETE FROM pagos WHERE id = ?`).run(id).changes > 0;
}

export interface PagoListado extends Pago {
  cliente_nombre: string;
  codigo: string;
}

export function listarPagos(filtro: { citaId?: number; desde?: string; hasta?: string } = {}): PagoListado[] {
  const condiciones: string[] = [];
  const params: (string | number)[] = [];
  if (filtro.citaId) {
    condiciones.push("p.cita_id = ?");
    params.push(filtro.citaId);
  }
  if (filtro.desde) {
    condiciones.push("p.fecha_iso >= ?");
    params.push(filtro.desde);
  }
  if (filtro.hasta) {
    condiciones.push("p.fecha_iso < ?");
    params.push(filtro.hasta);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
  return db()
    .prepare(
      `SELECT p.*, cl.nombre AS cliente_nombre, c.codigo AS codigo
       FROM pagos p
       JOIN citas c ON c.id = p.cita_id
       JOIN clientes cl ON cl.id = c.cliente_id
       ${where}
       ORDER BY p.fecha_iso DESC, p.id DESC`,
    )
    .all(...params) as unknown as PagoListado[];
}

export interface ResumenIngresos {
  ingresosCents: number;
  porCobrarCents: number;
  porMetodo: { metodo: string; total: number; n: number }[];
}

/** Resumen para el panel: ingresos = pagos registrados; por cobrar aparte. */
export function resumenIngresos(desdeISO: string, hastaISO: string): ResumenIngresos {
  const ingresos = db()
    .prepare(
      `SELECT COALESCE(SUM(p.importe_cents), 0) AS total
       FROM pagos p WHERE p.fecha_iso >= ? AND p.fecha_iso < ?`,
    )
    .get(desdeISO, hastaISO) as { total: number };

  const porMetodo = db()
    .prepare(
      `SELECT metodo, SUM(importe_cents) AS total, COUNT(*) AS n
       FROM pagos WHERE fecha_iso >= ? AND fecha_iso < ?
       GROUP BY metodo ORDER BY total DESC`,
    )
    .all(desdeISO, hastaISO) as { metodo: string; total: number; n: number }[];

  // Por cobrar: precio de citas activas (pendientes + confirmadas + completadas)
  // dentro del rango, menos lo ya cobrado de esas mismas citas.
  const fila = db()
    .prepare(
      `SELECT
         COALESCE(SUM(c.precio_cents), 0) AS pendiente_total,
         COALESCE((SELECT SUM(p2.importe_cents) FROM pagos p2
                   JOIN citas c2 ON c2.id = p2.cita_id
                   WHERE c2.inicio_iso >= ? AND c2.inicio_iso < ?
                     AND c2.estado != 'cancelada'), 0) AS cobrado
       FROM citas c
       WHERE c.inicio_iso >= ? AND c.inicio_iso < ? AND c.estado != 'cancelada'`,
    )
    .get(desdeISO, hastaISO, desdeISO, hastaISO) as { pendiente_total: number; cobrado: number };

  return {
    ingresosCents: ingresos.total,
    porCobrarCents: Math.max(0, fila.pendiente_total - fila.cobrado),
    porMetodo,
  };
}
