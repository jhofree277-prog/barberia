/** Configuration accessor with local SQLite + Supabase-ready shape. */
import { negocio } from "@/config/negocio";
import { db } from "@/server/db";
import type { AjustesNegocio, AjustesReserva, HorarioSemanal } from "@/server/tipos";

const DEFAULTS: AjustesNegocio = {
  ...negocio.reservasIniciales,
  ...negocio.configNegocioInicial,
};

function read(key: string): unknown | undefined {
  const row = db().prepare(`SELECT valor FROM ajustes WHERE clave = ?`).get(key) as
    | { valor: string }
    | undefined;
  if (!row) return undefined;
  try {
    return JSON.parse(row.valor);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  db()
    .prepare(
      `INSERT INTO ajustes (clave, valor) VALUES (?, ?)
       ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor`,
    )
    .run(key, JSON.stringify(value));
}

/** Full business configuration (maps to business_settings in Supabase). */
export function getBusinessConfig(): AjustesNegocio {
  return { ...DEFAULTS, ...((read("negocio") as Partial<AjustesNegocio>) ?? {}) };
}

export function saveBusinessConfig(config: Partial<AjustesNegocio>): AjustesNegocio {
  const next = { ...getBusinessConfig(), ...config };
  write("negocio", next);
  // Keep the legacy booking settings in sync so existing screens work.
  write("reserva", {
    antelacionMinHoras: next.antelacionMinHoras,
    diasReservables: next.diasReservables,
    intervaloMin: next.intervaloMin,
  });
  return next;
}

export function obtenerAjustesReserva(): AjustesReserva {
  const config = getBusinessConfig();
  return {
    antelacionMinHoras: config.antelacionMinHoras,
    diasReservables: config.diasReservables,
    intervaloMin: config.intervaloMin,
    confirmationWindowMin: config.confirmationWindowMin,
    holdMinutes: config.holdMinutes,
    gracePeriodMin: config.gracePeriodMin,
    reminderHoursBefore: config.reminderHoursBefore,
    whatsappNumber: config.whatsappNumber,
    address: config.address,
    addressReference: config.addressReference,
    city: config.city,
    country: config.country,
    mapsUrl: config.mapsUrl,
    logoUrl: config.logoUrl,
    noShowRestrictionCount: config.noShowRestrictionCount,
  };
}

export function guardarAjustesReserva(ajustes: Partial<AjustesReserva>): void {
  saveBusinessConfig(ajustes);
}

export function obtenerHorarioGlobal(): HorarioSemanal {
  const stored = read("horario") as HorarioSemanal | undefined;
  return stored ?? (JSON.parse(JSON.stringify(negocio.horarioInicial)) as HorarioSemanal);
}

export function guardarHorarioGlobal(horario: HorarioSemanal): void {
  write("horario", horario);
}
