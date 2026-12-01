/**
 * Cálculo de disponibilidad de la agenda.
 * El servidor es la única fuente de verdad: duración, precio, horarios,
 * descansos, días no laborables, antelación y solapes se resuelven aquí.
 */
import { db } from "@/server/db";
import { obtenerHorarioGlobal, obtenerAjustesReserva } from "@/server/repos/ajustes";
import { listarBarberos } from "@/server/repos/barberos";
import {
  combinar,
  diaSemana,
  hmDe,
  hoyISO,
  horasDesdeAhora,
  minutosDe,
  parseLocal,
  sumarDias,
  datetimeLocal,
} from "@/server/utilidades/fechas";
import type { AjustesReserva, Barbero, HorarioSemanal } from "@/server/tipos";

export interface TramoDia {
  activo: boolean;
  desde: string;
  hasta: string;
  descansos: { desde: string; hasta: string }[];
}

/** Horario efectivo de un barbero: el propio, o el global si no tiene. */
export function horarioDeBarbero(barbero: Barbero, global: HorarioSemanal): HorarioSemanal {
  if (!barbero.horario_json) return global;
  try {
    const propio = JSON.parse(barbero.horario_json) as HorarioSemanal;
    return { ...global, ...propio };
  } catch {
    return global;
  }
}

export function tramoDeFecha(horario: HorarioSemanal, fecha: string): TramoDia | null {
  return (horario[String(diaSemana(fecha))] as TramoDia) ?? null;
}

function cierresDeFecha(fecha: string): (number | null)[] {
  const filas = db()
    .prepare(`SELECT barbero_id FROM dias_no_laborables WHERE fecha = ?`)
    .all(fecha) as { barbero_id: number | null }[];
  return filas.map((f) => f.barbero_id);
}

export interface ParametrosSlots {
  fecha: string;
  duracionMin: number;
  ajustes: AjustesReserva;
  global: HorarioSemanal;
}

/** Franjas libres de UN barbero para una fecha (['HH:mm', …]). */
export function slotsDeBarbero(barbero: Barbero, p: ParametrosSlots): string[] {
  const cierres = cierresDeFecha(p.fecha);
  if (cierres.includes(null)) return [];
  if (cierres.includes(barbero.id)) return [];

  const horario = horarioDeBarbero(barbero, p.global);
  const tramo = tramoDeFecha(horario, p.fecha);
  if (!tramo?.activo) return [];

  const hoy = hoyISO();
  if (p.fecha < hoy) return [];
  if (p.fecha > sumarDias(hoy, p.ajustes.diasReservables)) return [];

  const iniDia = minutosDe(tramo.desde);
  const finDia = minutosDe(tramo.hasta);
  if (finDia - iniDia < p.duracionMin) return [];

  // Antelación mínima para hoy
  let corte = 0;
  if (p.fecha === hoy) {
    const ahora = new Date();
    corte = ahora.getHours() * 60 + ahora.getMinutes() + p.ajustes.antelacionMinHoras * 60;
  }

  const descansos = tramo.descansos.map((d) => ({ ini: minutosDe(d.desde), fin: minutosDe(d.hasta) }));
  const bloqueos = db()
    .prepare(
      `SELECT desde, hasta FROM bloqueos
       WHERE fecha = ? AND (barbero_id IS NULL OR barbero_id = ?)`,
    )
    .all(p.fecha, barbero.id) as { desde: string; hasta: string }[];
  for (const b of bloqueos) {
    descansos.push({ ini: minutosDe(b.desde), fin: minutosDe(b.hasta) });
  }
  const ocupadas = db()
    .prepare(
      `SELECT inicio_iso, fin_iso FROM citas
       WHERE barbero_id = ? AND estado NOT IN ('cancelada','rechazada','expirada') AND inicio_iso >= ? AND inicio_iso < ?
       ORDER BY inicio_iso`,
    )
    .all(barbero.id, combinar(p.fecha, "00:00"), combinar(p.fecha, "23:59")) as {
    inicio_iso: string;
    fin_iso: string;
  }[];
  const ocupados = ocupadas.map((o) => ({
    ini: minutosDe(o.inicio_iso.split("T")[1]),
    fin: minutosDe(o.fin_iso.split("T")[1]),
  }));

  const paso = Math.max(5, p.ajustes.intervaloMin);
  const slots: string[] = [];
  for (let s = iniDia; s + p.duracionMin <= finDia; s += paso) {
    const e = s + p.duracionMin;
    if (s < corte) continue;
    if (descansos.some((d) => s < d.fin && e > d.ini)) continue;
    if (ocupados.some((o) => s < o.fin && e > o.ini)) continue;
    slots.push(hmDe(s));
  }
  return slots;
}

/** Franjas libres para la reserva pública. barberoId null = intersección de todos. */
export function slotsDisponibles(parametros: {
  fecha: string;
  duracionMin: number;
  barberoId: number | null;
}): string[] {
  const ajustes = obtenerAjustesReserva();
  const global = obtenerHorarioGlobal();
  const activos = listarBarberos();
  if (!activos.length) return [];

  if (parametros.barberoId) {
    const barbero = activos.find((b) => b.id === parametros.barberoId);
    if (!barbero) return [];
    return slotsDeBarbero(barbero, { ...parametros, ajustes, global });
  }

  const listas = activos.map((b) => slotsDeBarbero(b, { ...parametros, ajustes, global }));
  return listas.reduce((comunes, lista) => comunes.filter((s) => lista.includes(s)));
}

/** ¿Existe ya una cita activa que se solape con [inicio, fin) de ese barbero? */
export function haySolape(
  barberoId: number,
  inicioISO: string,
  finISO: string,
  excluirCitaId?: number,
): boolean {
  const fila = db()
    .prepare(
      `SELECT id FROM citas
       WHERE barbero_id = ? AND estado NOT IN ('cancelada','rechazada','expirada')
         AND inicio_iso < ? AND fin_iso > ?
         AND (? IS NULL OR id != ?)
       LIMIT 1`,
    )
    .get(barberoId, finISO, inicioISO, excluirCitaId ?? null, excluirCitaId ?? null);
  return Boolean(fila);
}

/** Validación de un instante concreto (usado por la API de disponibilidad). */
export function validarInstante(parametros: {
  barberoId: number | null;
  fecha: string;
  hora: string;
  duracionMin: number;
}): { ok: boolean; motivo?: string } {
  const ajustes = obtenerAjustesReserva();
  const global = obtenerHorarioGlobal();
  const inicioISO = combinar(parametros.fecha, parametros.hora);
  if (horasDesdeAhora(inicioISO) < ajustes.antelacionMinHoras) {
    return { ok: false, motivo: `Elige una hora con al menos ${ajustes.antelacionMinHoras} h de antelación.` };
  }
  const libres = slotsDisponibles(parametros);
  if (!libres.includes(parametros.hora)) {
    return { ok: false, motivo: "Ese horario no está disponible." };
  }
  return { ok: true };
}

export function finDeCita(inicioISO: string, duracionMin: number): string {
  return datetimeLocal(new Date(parseLocal(inicioISO).getTime() + duracionMin * 60_000));
}
