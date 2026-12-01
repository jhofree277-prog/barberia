/** Estadísticas del panel. Cero datos inventados: todo sale de la BD real. */
import { db } from "@/server/db";
import type { EstadoCita } from "@/server/tipos";

export interface Estadisticas {
  porEstado: Record<EstadoCita, number>;
  serviciosMasPedidos: { nombre: string; n: number; total_cents: number }[];
  citasPorBarbero: { nombre: string; n: number; ingresos_cents: number }[];
  ocupacionPorHora: { hora: string; n: number }[];
}

export function estadisticas(desdeISO: string, hastaISO: string): Estadisticas {
  const conex = db();

  const estados = conex
    .prepare(
      `SELECT estado, COUNT(*) AS n FROM citas
       WHERE inicio_iso >= ? AND inicio_iso < ? GROUP BY estado`,
    )
    .all(desdeISO, hastaISO) as { estado: EstadoCita; n: number }[];
  const porEstado: Record<EstadoCita, number> = {
    pendiente_cliente: 0,
    pendiente_admin: 0,
    confirmada: 0,
    rechazada: 0,
    cancelada: 0,
    atendida: 0,
    no_show: 0,
    expirada: 0,
  };
  for (const e of estados) {
    const legacy = e.estado as string;
    const normalizado =
      legacy === "pendiente"
        ? "pendiente_cliente"
        : legacy === "completada"
          ? "atendida"
          : e.estado;
    if (normalizado in porEstado) porEstado[normalizado] += e.n;
  }

  const serviciosMasPedidos = conex
    .prepare(
      `SELECT s.nombre, COUNT(*) AS n, SUM(c.precio_cents) AS total_cents
       FROM citas c JOIN servicios s ON s.id = c.servicio_id
       WHERE c.inicio_iso >= ? AND c.inicio_iso < ?
       GROUP BY s.id ORDER BY n DESC LIMIT 10`,
    )
    .all(desdeISO, hastaISO) as { nombre: string; n: number; total_cents: number }[];

  // Ingresos por barbero: SOLO pagos registrados de sus citas
  const citasPorBarbero = conex
    .prepare(
      `SELECT b.nombre,
              COUNT(c.id) AS n,
              COALESCE((SELECT SUM(p.importe_cents) FROM pagos p
                        JOIN citas c2 ON c2.id = p.cita_id
                        WHERE c2.barbero_id = b.id AND c2.inicio_iso >= ? AND c2.inicio_iso < ?), 0) AS ingresos_cents
       FROM barberos b
       LEFT JOIN citas c ON c.barbero_id = b.id AND c.inicio_iso >= ? AND c.inicio_iso < ?
       GROUP BY b.id ORDER BY n DESC`,
    )
    .all(desdeISO, hastaISO, desdeISO, hastaISO) as { nombre: string; n: number; ingresos_cents: number }[];

  const ocupacionPorHora = conex
    .prepare(
      `SELECT substr(inicio_iso, 12, 5) AS hora, COUNT(*) AS n
       FROM citas WHERE inicio_iso >= ? AND inicio_iso < ? AND estado != 'cancelada'
       GROUP BY hora ORDER BY hora`,
    )
    .all(desdeISO, hastaISO) as { hora: string; n: number }[];

  return { porEstado, serviciosMasPedidos, citasPorBarbero, ocupacionPorHora };
}
