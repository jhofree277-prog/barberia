/**
 * Reservas (citas). El punto crítico: `crearCita` valida y escribe dentro de
 * una transacción BEGIN IMMEDIATE, de modo que la comprobación de solapes y
 * la inserción son atómicas. Además existe un índice único parcial
 * (barbero_id, inicio_iso) WHERE estado NOT IN ('cancelada','rechazada','expirada') como segunda barrera.
 */
import { randomBytes } from "node:crypto";
import { db, type Conex } from "@/server/db";
import { createToken, tokenHash, consumeToken } from "@/server/tokens";
import { getBusinessConfig } from "@/server/config";
import { finDeCita, slotsDeBarbero, slotsDisponibles } from "@/server/agenda";
import { obtenerHorarioGlobal, obtenerAjustesReserva } from "@/server/config";
import { listarBarberos, obtenerBarbero } from "@/server/repos/barberos";
import { obtenerServicio } from "@/server/repos/servicios";
import {
  combinar,
  datetimeLocal,
  esFechaISO,
  esHM,
  hoyISO,
  horasDesdeAhora,
  parseLocal,
  sumarDias,
} from "@/server/utilidades/fechas";
import type { Barbero, Cita, CitaCompleta, EstadoCita, Servicio } from "@/server/tipos";

const ALFABETO_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generarCodigo(): string {
  const bytes = randomBytes(5);
  let codigo = "";
  for (let i = 0; i < 5; i++) codigo += ALFABETO_CODIGO[bytes[i] % ALFABETO_CODIGO.length];
  return `LGD-${codigo}`;
}

/** Next available starts for the same service, ordered by proximity. */
export function alternativas(
  servicioId: number,
  barberoId: number | null,
  fecha: string,
  hora: string,
  limite = 5,
): string[] {
  const servicio = obtenerServicio(servicioId);
  if (!servicio) return [];
  const ajustes = obtenerAjustesReserva();
  const global = obtenerHorarioGlobal();
  const activos = listarBarberos();
  const inicio = combinar(fecha, hora);
  const resultados: { iso: string; distancia: number }[] = [];
  const numeros = (s: string): number => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  };
  for (let dia = 0; dia <= ajustes.diasReservables; dia++) {
    const f = sumarDias(fecha, dia);
    const candidatos =
      barberoId === null
        ? slotsDisponibles({
            fecha: f,
            duracionMin: servicio.duracion_min,
            barberoId: null,
          })
        : (() => {
            const b = activos.find((x) => x.id === barberoId);
            return b ? slotsDeBarbero(b, { fecha: f, duracionMin: servicio.duracion_min, ajustes, global }) : [];
          })();
    for (const h of candidatos) {
      const iso = combinar(f, h);
      if (iso <= inicio) continue;
      resultados.push({ iso, distancia: numeros(h) - numeros(hora) + dia * 1440 });
    }
    if (resultados.length >= limite * 3) break;
  }
  return resultados
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, limite)
    .map((r) => r.iso);
}

export interface SolicitudReserva {
  servicioId: number;
  barberoId: number | null;
  fecha: string;
  hora: string;
  nombre: string;
  telefono: string;
  email?: string | null;
  notas?: string | null;
  consentimiento: boolean;
}

export type ResultadoReserva =
  | {
      ok: true;
      codigo: string;
      cita: Cita;
      barberoNombre: string;
      servicio: Servicio;
      confirmToken: string;
      manageToken: string;
      cancelToken: string;
      alternativas: string[];
    }
  | {
      ok: false;
      error: string;
      campo?: string;
      conflicto?: boolean;
      alternativas?: string[];
    };

function error(
  mensaje: string,
  campo?: string,
  conflicto = false,
  alternativas?: string[],
): ResultadoReserva {
  return { ok: false, error: mensaje, campo, conflicto, alternativas };
}

/** ¿Hay ya una cita (no cancelada) que se solape con ese tramo? */
function solapeExistente(
  conex: Conex,
  barberoId: number,
  inicioISO: string,
  finISO: string,
  excluirCitaId?: number,
): boolean {
  const fila = conex
    .prepare(
      `SELECT id FROM citas
       WHERE barbero_id = ? AND estado NOT IN ('cancelada','rechazada','expirada')
         AND inicio_iso < ? AND fin_iso > ?
         ${excluirCitaId ? "AND id != ?" : ""}
       LIMIT 1`,
    )
    .get(...(excluirCitaId ? [barberoId, finISO, inicioISO, excluirCitaId] : [barberoId, finISO, inicioISO]));
  return Boolean(fila);
}

function normalizarTelefono(v: string): string {
  return v.replace(/[\s()-]/g, "");
}

export function crearCita(solicitud: SolicitudReserva): ResultadoReserva {
  if (!solicitud.consentimiento) {
    return error("Debes aceptar la política de privacidad para reservar.", "consentimiento");
  }
  const nombre = (solicitud.nombre || "").trim().replace(/\s+/g, " ");
  if (nombre.length < 2 || nombre.length > 80) return error("Indica tu nombre.", "nombre");
  const telefono = normalizarTelefono(solicitud.telefono || "");
  if (!/^\+?\d{7,15}$/.test(telefono)) return error("Indica un teléfono válido.", "telefono");
  const email = (solicitud.email || "").trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return error("El correo no es válido.", "email");
  if (!esFechaISO(solicitud.fecha) || !esHM(solicitud.hora)) {
    return error("Fecha u hora no válidas.");
  }

  const conex = db();
  conex.exec("BEGIN IMMEDIATE");
  let resultado: ResultadoReserva;
  try {
    resultado = crearInterno({ ...solicitud, nombre, telefono, email: email || null });
    if (resultado.ok) conex.exec("COMMIT");
    else conex.exec("ROLLBACK");
  } catch (e) {
    conex.exec("ROLLBACK");
    const mensaje = String(e);
    if (mensaje.includes("UNIQUE") || mensaje.toLowerCase().includes("constraint")) {
      return error(
        "Ese hueco acaba de ocuparse. Elige otra hora.",
        undefined,
        true,
        alternativas(solicitud.servicioId, solicitud.barberoId, solicitud.fecha, solicitud.hora),
      );
    }
    throw e;
  }
  return resultado;
}

function crearInterno(s: SolicitudReserva): ResultadoReserva {
  const servicio = obtenerServicio(s.servicioId);
  if (!servicio || !servicio.activo) return error("Ese servicio no está disponible.", "servicio");

  const ajustes = obtenerAjustesReserva();
  const global = obtenerHorarioGlobal();
  const hoy = hoyISO();

  if (s.fecha < hoy) return error("Esa fecha ya ha pasado.", "fecha");
  if (s.fecha > sumarDias(hoy, ajustes.diasReservables)) {
    return error(`Solo se puede reservar con hasta ${ajustes.diasReservables} días de antelación.`, "fecha");
  }
  const inicioISO = combinar(s.fecha, s.hora);
  if (horasDesdeAhora(inicioISO) < ajustes.antelacionMinHoras) {
    return error(`Elige una hora con al menos ${ajustes.antelacionMinHoras} h de antelación.`, "hora");
  }

  const activos = listarBarberos();
  if (!activos.length) return error("No hay barberos disponibles todavía.");

  const conex = db();
  const parametros = { fecha: s.fecha, duracionMin: servicio.duracion_min, ajustes, global };
  const finPropio = finDeCita(inicioISO, servicio.duracion_min);
  let barbero: Barbero | undefined;
  if (s.barberoId) {
    barbero = activos.find((b) => b.id === s.barberoId);
    if (!barbero) return error("Ese barbero no está disponible.", "barbero");
    if (!slotsDeBarbero(barbero, parametros).includes(s.hora)) {
      // ¿El hueco está ocupado por otra cita (carrera) o es un horario imposible?
      const ocupado = solapeExistente(conex, barbero.id, inicioISO, finPropio);
      return error(
        ocupado
          ? "Ese hueco acaba de ocuparse. Elige otra hora."
          : "Ese barbero no tiene libre esa hora. Elige otro horario.",
        "hora",
        ocupado,
        alternativas(s.servicioId, barbero.id, s.fecha, s.hora),
      );
    }
  } else {
    const libres = activos.filter((b) => slotsDeBarbero(b, parametros).includes(s.hora));
    if (!libres.length) {
      const ocupado = activos.some((b) => solapeExistente(conex, b.id, inicioISO, finPropio));
      return error(
        ocupado
          ? "Ese hueco acaba de ocuparse. Elige otra hora."
          : "No queda ninguna franja libre a esa hora.",
        "hora",
        ocupado,
        alternativas(s.servicioId, null, s.fecha, s.hora),
      );
    }
    barbero = libres[0];
  }

  // Cliente: alta o actualización por teléfono
  const existente = conex.prepare(`SELECT id FROM clientes WHERE telefono = ?`).get(s.telefono) as
    | { id: number }
    | undefined;
  let clienteId: number;
  if (existente) {
    clienteId = existente.id;
    conex
      .prepare(`UPDATE clientes SET nombre = ?, email = COALESCE(?, email) WHERE id = ?`)
      .run(s.nombre, s.email ?? null, clienteId);
  } else {
    const r = conex
      .prepare(`INSERT INTO clientes (nombre, telefono, email, notas, creado_iso) VALUES (?, ?, ?, NULL, ?)`)
      .run(s.nombre, s.telefono, s.email, new Date().toISOString().replace("T", " ").slice(0, 19));
    clienteId = Number(r.lastInsertRowid);
  }

  let codigo = generarCodigo();
  while (conex.prepare(`SELECT 1 FROM citas WHERE codigo = ?`).get(codigo)) codigo = generarCodigo();

  const finISO = finDeCita(inicioISO, servicio.duracion_min);
  const r = conex
    .prepare(
      `INSERT INTO citas (codigo, servicio_id, barbero_id, cliente_id, inicio_iso, fin_iso,
        duracion_min, precio_cents, estado, origen, notas, creado_iso, actualizado_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente_cliente', 'web', ?, ?, datetime('now'))`,
    )
    .run(
      codigo,
      servicio.id,
      barbero.id,
      clienteId,
      inicioISO,
      finISO,
      servicio.duracion_min,
      servicio.precio_cents,
      s.notas?.trim() || null,
      new Date().toISOString().replace("T", " ").slice(0, 19),
    );

  const citaId = Number(r.lastInsertRowid);
  const confirmToken = createToken(citaId, "confirm", ajustes.confirmationWindowMin);
  const manageToken = createToken(citaId, "manage", ajustes.diasReservables * 24 * 60);
  const cancelToken = createToken(citaId, "cancel", ajustes.diasReservables * 24 * 60);
  conex
    .prepare(`UPDATE citas SET confirmation_token_hash = ?, manage_token_hash = ? WHERE id = ?`)
    .run(tokenHash(confirmToken), tokenHash(manageToken), citaId);

  const cita = conex.prepare(`SELECT * FROM citas WHERE id = ?`).get(citaId) as unknown as Cita;
  return {
    ok: true,
    codigo,
    cita,
    barberoNombre: barbero.nombre,
    servicio,
    confirmToken,
    manageToken,
    cancelToken,
    alternativas: [],
  };
}

/* ----------------------------- Capa de administración ----------------------------- */

const SQL_CITA_COMPLETA = `
  SELECT c.*,
         cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono, cl.email AS cliente_email,
         s.nombre AS servicio_nombre, b.nombre AS barbero_nombre,
         COALESCE((SELECT SUM(p.importe_cents) FROM pagos p WHERE p.cita_id = c.id), 0) AS pagado_cents
  FROM citas c
  JOIN clientes cl ON cl.id = c.cliente_id
  JOIN servicios s ON s.id = c.servicio_id
  JOIN barberos b ON b.id = c.barbero_id`;

export interface FiltroCitas {
  desde: string; // inclusive 'YYYY-MM-DDTHH:mm'
  hasta: string; // exclusive
  estado?: EstadoCita;
  barberoId?: number;
  busqueda?: string;
}

export function listarCitas(filtro: FiltroCitas): CitaCompleta[] {
  const filtros = ["c.inicio_iso >= ?", "c.inicio_iso < ?"];
  const params: (string | number)[] = [filtro.desde, filtro.hasta];
  if (filtro.estado) {
    filtros.push("c.estado = ?");
    params.push(filtro.estado);
  }
  if (filtro.barberoId) {
    filtros.push("c.barbero_id = ?");
    params.push(filtro.barberoId);
  }
  if (filtro.busqueda?.trim()) {
    const b = `%${filtro.busqueda.trim()}%`;
    filtros.push("(cl.nombre LIKE ? OR cl.telefono LIKE ? OR c.codigo LIKE ?)");
    params.push(b, b, b);
  }
  return db()
    .prepare(`${SQL_CITA_COMPLETA} WHERE ${filtros.join(" AND ")} ORDER BY c.inicio_iso`)
    .all(...params) as unknown as CitaCompleta[];
}

export function obtenerCita(id: number): CitaCompleta | null {
  return (db().prepare(`${SQL_CITA_COMPLETA} WHERE c.id = ?`).get(id) as unknown as CitaCompleta) ?? null;
}

export function listarCitasDeCliente(clienteId: number): CitaCompleta[] {
  return db()
    .prepare(`${SQL_CITA_COMPLETA} WHERE c.cliente_id = ? ORDER BY c.inicio_iso DESC`)
    .all(clienteId) as unknown as CitaCompleta[];
}

export function obtenerCitaPorCodigo(codigo: string): CitaCompleta | null {
  return (db().prepare(`${SQL_CITA_COMPLETA} WHERE c.codigo = ?`).get(codigo) as unknown as CitaCompleta) ?? null;
}

export type ResultadoAdmin = { ok: true } | { ok: false; error: string };

const ESTADOS: EstadoCita[] = [
  "pendiente_cliente",
  "pendiente_admin",
  "confirmada",
  "rechazada",
  "cancelada",
  "atendida",
  "no_show",
  "expirada",
];

export function cambiarEstadoCita(id: number, estado: EstadoCita): ResultadoAdmin {
  if (!ESTADOS.includes(estado)) return { ok: false, error: "Estado no válido." };
  const before = db().prepare(`SELECT estado FROM citas WHERE id = ?`).get(id) as { estado: EstadoCita } | undefined;
  if (!before) return { ok: false, error: "Cita no encontrada." };
  const r = db()
    .prepare(`UPDATE citas SET estado = ?, actualizado_iso = datetime('now') WHERE id = ?`)
    .run(estado, id);
  db()
    .prepare(
      `INSERT INTO auditoria (accion, entidad, entidad_id, antes, despues, creado_iso)
       VALUES ('cambiar_estado', 'citas', ?, ?, ?, datetime('now'))`,
    )
    .run(String(id), JSON.stringify(before), JSON.stringify({ estado }));
  return r.changes > 0 ? { ok: true } : { ok: false, error: "Cita no encontrada." };
}

/* ------------------------- Flujo público con tokens ------------------------- */

export function confirmarCitaPorToken(token: string): ResultadoAdmin & { cita?: CitaCompleta } {
  const valido = consumeToken(token, "confirm");
  if (!valido.ok) return { ok: false, error: valido.error };
  const cita = obtenerCita(valido.citaId);
  if (!cita) return { ok: false, error: "Reserva no encontrada." };
  if (cita.estado !== "pendiente_cliente") {
    return { ok: false, error: "Esta solicitud ya no está pendiente de confirmación." };
  }
  db()
    .prepare(
      `UPDATE citas SET estado = 'confirmada', customer_confirmed_iso = datetime('now'),
       actualizado_iso = datetime('now') WHERE id = ?`,
    )
    .run(cita.id);
  db()
    .prepare(
      `INSERT INTO auditoria (accion, entidad, entidad_id, despues, creado_iso)
       VALUES ('confirmacion_cliente', 'citas', ?, ?, datetime('now'))`,
    )
    .run(String(cita.id), JSON.stringify({ estado: "confirmada" }));
  return { ok: true, cita: obtenerCita(cita.id) ?? undefined };
}

export function cancelarCitaPorToken(token: string): ResultadoAdmin {
  const valido = consumeToken(token, "cancel");
  if (!valido.ok) return { ok: false, error: valido.error };
  const cita = obtenerCita(valido.citaId);
  if (!cita) return { ok: false, error: "Reserva no encontrada." };
  if (["atendida", "no_show"].includes(cita.estado)) {
    return { ok: false, error: "Esta cita ya no se puede cancelar." };
  }
  return cambiarEstadoCita(cita.id, "cancelada");
}

export function citaPorTokenManage(token: string): CitaCompleta | null {
  const valido = consumeToken(token, "manage");
  if (!valido.ok) return null;
  return obtenerCita(valido.citaId);
}

/** Server-side expiration job. Safe to call on every request or from cron. */
export function expirarSolicitudes(): number {
  const config = getBusinessConfig();
  const filas = db()
    .prepare(
      `SELECT id FROM citas WHERE estado = 'pendiente_cliente'
       AND creado_iso < datetime('now', '-' || ? || ' minutes')`,
    )
    .all(config.confirmationWindowMin) as { id: number }[];
  for (const fila of filas) {
    cambiarEstadoCita(fila.id, "expirada");
    db()
      .prepare(`UPDATE tokens_reserva SET usado_iso = datetime('now') WHERE cita_id = ? AND usado_iso IS NULL`)
      .run(fila.id);
  }
  return filas.length;
}

export interface DatosCitaAdmin {
  barberoId: number;
  inicioISO: string;
  duracionMin: number;
  servicioId?: number;
  precioCents?: number;
  notas?: string | null;
}

/** Mueve/edita una cita validando solapes (también desde el panel). */
export function moverCita(id: number, datos: DatosCitaAdmin): ResultadoAdmin {
  const cita = obtenerCita(id);
  if (!cita) return { ok: false, error: "Cita no encontrada." };
  if (cita.estado === "cancelada") return { ok: false, error: "No se puede mover una cita cancelada." };
  if (!esFechaISO(datos.inicioISO.split("T")[0]) || !esHM(datos.inicioISO.split("T")[1])) {
    return { ok: false, error: "Fecha u hora no válidas." };
  }
  const barbero = obtenerBarbero(datos.barberoId);
  if (!barbero || !barbero.activo) return { ok: false, error: "Barbero no disponible." };

  const finISO = finDeCita(datos.inicioISO, datos.duracionMin);
  const conex = db();
  conex.exec("BEGIN IMMEDIATE");
  try {
    const solape = conex
      .prepare(
        `SELECT id FROM citas
         WHERE barbero_id = ? AND estado NOT IN ('cancelada','rechazada','expirada')
           AND inicio_iso < ? AND fin_iso > ? AND id != ?
         LIMIT 1`,
      )
      .get(datos.barberoId, finISO, datos.inicioISO, id);
    if (solape) {
      conex.exec("ROLLBACK");
      return { ok: false, error: "Ese barbero ya tiene una cita que se solapa en ese horario." };
    }
    conex
      .prepare(
        `UPDATE citas SET barbero_id = ?, inicio_iso = ?, fin_iso = ?, duracion_min = ?,
         precio_cents = COALESCE(?, precio_cents), servicio_id = COALESCE(?, servicio_id),
         notas = COALESCE(?, notas) WHERE id = ?`,
      )
      .run(
        datos.barberoId,
        datos.inicioISO,
        finISO,
        datos.duracionMin,
        datos.precioCents ?? null,
        datos.servicioId ?? null,
        datos.notas ?? null,
        id,
      );
    conex.exec("COMMIT");
    return { ok: true };
  } catch (e) {
    conex.exec("ROLLBACK");
    if (String(e).includes("UNIQUE")) return { ok: false, error: "Ya existe una cita en ese hueco." };
    throw e;
  }
}

export interface DatosCitaNueva {
  servicioId: number;
  barberoId: number;
  inicioISO: string;
  clienteNombre: string;
  clienteTelefono: string;
  clienteEmail?: string | null;
  notas?: string | null;
  estado: EstadoCita;
}

/** Alta de cita desde el panel (el precio SIEMPRE sale del servicio en servidor). */
export function crearCitaAdmin(datos: DatosCitaNueva): ResultadoAdmin & { id?: number } {
  const servicio = obtenerServicio(datos.servicioId);
  if (!servicio) return { ok: false, error: "Servicio no encontrado." };
  const barbero = obtenerBarbero(datos.barberoId);
  if (!barbero || !barbero.activo) return { ok: false, error: "Barbero no disponible." };
  if (!esFechaISO(datos.inicioISO.split("T")[0]) || !esHM(datos.inicioISO.split("T")[1])) {
    return { ok: false, error: "Fecha u hora no válidas." };
  }
  const nombre = datos.clienteNombre.trim();
  const telefono = normalizarTelefono(datos.clienteTelefono);
  if (nombre.length < 2) return { ok: false, error: "Indica el nombre del cliente." };
  if (!/^\+?\d{7,15}$/.test(telefono)) return { ok: false, error: "Teléfono no válido." };
  if (!ESTADOS.includes(datos.estado)) return { ok: false, error: "Estado no válido." };

  const conex = db();
  conex.exec("BEGIN IMMEDIATE");
  try {
    const finISO = finDeCita(datos.inicioISO, servicio.duracion_min);
    const solape = datos.estado !== "cancelada" && conex
      .prepare(
        `SELECT id FROM citas
         WHERE barbero_id = ? AND estado NOT IN ('cancelada','rechazada','expirada') AND inicio_iso < ? AND fin_iso > ?
         LIMIT 1`,
      )
      .get(datos.barberoId, finISO, datos.inicioISO);
    if (solape) {
      conex.exec("ROLLBACK");
      return { ok: false, error: "Ese barbero ya tiene una cita que se solapa en ese horario." };
    }

    const existente = conex.prepare(`SELECT id FROM clientes WHERE telefono = ?`).get(telefono) as
      | { id: number }
      | undefined;
    let clienteId: number;
    if (existente) {
      clienteId = existente.id;
      conex
        .prepare(`UPDATE clientes SET nombre = ?, email = COALESCE(?, email) WHERE id = ?`)
        .run(nombre, datos.clienteEmail || null, clienteId);
    } else {
      const r = conex
        .prepare(`INSERT INTO clientes (nombre, telefono, email, notas, creado_iso) VALUES (?, ?, ?, NULL, ?)`)
        .run(nombre, telefono, datos.clienteEmail || null, new Date().toISOString().replace("T", " ").slice(0, 19));
      clienteId = Number(r.lastInsertRowid);
    }

    let codigo = generarCodigo();
    while (conex.prepare(`SELECT 1 FROM citas WHERE codigo = ?`).get(codigo)) codigo = generarCodigo();

    const r = conex
      .prepare(
        `INSERT INTO citas (codigo, servicio_id, barbero_id, cliente_id, inicio_iso, fin_iso,
          duracion_min, precio_cents, estado, origen, notas, creado_iso)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'panel', ?, ?)`,
      )
      .run(
        codigo,
        servicio.id,
        barbero.id,
        clienteId,
        datos.inicioISO,
        finISO,
        servicio.duracion_min,
        servicio.precio_cents,
        datos.estado,
        datos.notas?.trim() || null,
        new Date().toISOString().replace("T", " ").slice(0, 19),
      );
    conex.exec("COMMIT");
    return { ok: true, id: Number(r.lastInsertRowid) };
  } catch (e) {
    conex.exec("ROLLBACK");
    if (String(e).includes("UNIQUE")) return { ok: false, error: "Ya existe una cita en ese hueco." };
    throw e;
  }
}
