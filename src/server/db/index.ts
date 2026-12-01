/**
 * Inicialización de la base de datos SQLite local (node:sqlite, incluido en
 * Node 24 — cero dependencias nativas). Toda la SQL vive en esta capa y en
 * `src/server/repos/*`; migrar a Postgres significa reimplementar estos
 * módulos sin tocar la lógica de negocio ni las rutas.
 */
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { negocio } from "@/config/negocio";
import { hashPassword } from "@/server/passwords";
import type { HorarioSemanal } from "@/server/tipos";

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS servicios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  duracion_min INTEGER NOT NULL,
  precio_cents INTEGER NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'corte',
  activo INTEGER NOT NULL DEFAULT 1,
  orden INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS barberos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  especialidad TEXT NOT NULL DEFAULT '',
  descripcion TEXT NOT NULL DEFAULT '',
  foto TEXT,
  horario_json TEXT,
  activo INTEGER NOT NULL DEFAULT 1,
  orden INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL,
  email TEXT,
  notas TEXT,
  creado_iso TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_telefono ON clientes(telefono);

CREATE TABLE IF NOT EXISTS citas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  servicio_id INTEGER NOT NULL REFERENCES servicios(id),
  barbero_id INTEGER NOT NULL REFERENCES barberos(id),
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  inicio_iso TEXT NOT NULL,
  fin_iso TEXT NOT NULL,
  duracion_min INTEGER NOT NULL,
  precio_cents INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente_cliente'
    CHECK (estado IN ('pendiente_cliente','pendiente_admin','confirmada','rechazada','cancelada','atendida','no_show','expirada')),
  origen TEXT NOT NULL DEFAULT 'web',
  notas TEXT,
  confirmation_token_hash TEXT,
  manage_token_hash TEXT,
  customer_confirmed_iso TEXT,
  reminder_sent_iso TEXT,
  creado_iso TEXT NOT NULL,
  actualizado_iso TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_citas_inicio ON citas(inicio_iso);
CREATE INDEX IF NOT EXISTS idx_citas_barbero_inicio ON citas(barbero_id, inicio_iso);
CREATE INDEX IF NOT EXISTS idx_citas_estado ON citas(estado);
-- Segunda barrera de choques: dos citas activas no pueden empezar a la vez
-- en el mismo barbero, ni siquiera si algún código obviara la validación.
-- SQLite no soporta índices EXCLUDE; la exclusión real por rango se valida
-- dentro de BEGIN IMMEDIATE. En Supabase se usa un EXCLUDE USING gist.
CREATE UNIQUE INDEX IF NOT EXISTS idx_citas_unico_slot
  ON citas(barbero_id, inicio_iso) WHERE estado NOT IN ('cancelada','rechazada','expirada');

CREATE TABLE IF NOT EXISTS pagos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cita_id INTEGER NOT NULL REFERENCES citas(id) ON DELETE CASCADE,
  importe_cents INTEGER NOT NULL,
  metodo TEXT NOT NULL CHECK (metodo IN ('efectivo','tarjeta','yape','plin','otro')),
  fecha_iso TEXT NOT NULL,
  nota TEXT,
  creado_iso TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pagos_cita ON pagos(cita_id);
CREATE INDEX IF NOT EXISTS idx_pagos_fecha ON pagos(fecha_iso);

CREATE TABLE IF NOT EXISTS dias_no_laborables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL,
  barbero_id INTEGER REFERENCES barberos(id) ON DELETE CASCADE,
  motivo TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_dias_no_laborables
  ON dias_no_laborables(fecha, IFNULL(barbero_id, 0));

CREATE TABLE IF NOT EXISTS ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT NOT NULL UNIQUE,
  hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'admin'
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creado_iso TEXT NOT NULL,
  expira_iso TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intentos_login (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  usuario TEXT NOT NULL,
  exito INTEGER NOT NULL DEFAULT 0,
  iso TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tokens_reserva (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cita_id INTEGER NOT NULL REFERENCES citas(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL CHECK (tipo IN ('manage','confirm','cancel','reminder')),
  expira_iso TEXT NOT NULL,
  usado_iso TEXT,
  creado_iso TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bloqueos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barbero_id INTEGER REFERENCES barberos(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL,
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL,
  motivo TEXT
);

CREATE TABLE IF NOT EXISTS notificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cita_id INTEGER REFERENCES citas(id) ON DELETE CASCADE,
  canal TEXT NOT NULL CHECK (canal IN ('whatsapp','webhook','manual_link')),
  evento TEXT NOT NULL,
  payload TEXT NOT NULL,
  estado TEXT NOT NULL,
  error TEXT,
  creado_iso TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accion TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id TEXT,
  antes TEXT,
  despues TEXT,
  creado_iso TEXT NOT NULL
);
`;

declare global {
  // eslint-disable-next-line no-var
  var __dbIbt: Conex | undefined;
}

function sembrar(db: Conex): void {
  const cuenta = (tabla: string): number =>
    (db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get() as { n: number }).n;

  // Carta de LEGENDS BARBERSHOP (precios en céntimos de sol). Un precio 0
  // significa "a cotizar": la web lo muestra como «A cotizar», nunca como gratis.
  if (cuenta("servicios") === 0) {
    const insert = db.prepare(
      `INSERT INTO servicios (nombre, descripcion, duracion_min, precio_cents, categoria, activo, orden)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
    );
    const ejemplos: [string, string, number, number, string][] = [
      ["Servicio Premium", "Corte de cabello a máquina o tijera. Incluye lavado y peinado.", 45, 3500, "Cortes"],
      ["Servicio VIP", "Corte con asesoría de imagen, lavado, mascarilla y perfilado de cejas.", 60, 4000, "Cortes"],
      ["Servicio Golden", "Corte con asesoría, lavado, perfilado de cejas, styling y limpieza facial con vapor de ozono.", 80, 7500, "Cortes"],
      ["Perfilado de barba Basic", "Corte o afeitado de barba a gusto del cliente o con la asesoría del barbero.", 15, 1500, "Barba"],
      ["Perfilado de barba con pigmento", "Perfilado de barba con pigmento para disimular zonas despobladas.", 15, 2000, "Barba"],
      ["Cubrimiento de canas", "Cubrimiento de canas en cabello o barba.", 70, 7000, "Color"],
      ["Tinte", "Tinte de cabello con asesoría de color. Se cotiza según el largo y el tono.", 180, 0, "Color"],
      ["Ondulación o semiondulación permanente", "Rizos u ondas permanentes. Incluye corte de cabello.", 140, 13000, "Química"],
      ["Alisado permanente", "Alisado para cabello ondulado o rebelde. Incluye corte de cabello.", 120, 17000, "Química"],
    ];
    ejemplos.forEach((e, i) => insert.run(e[0], e[1], e[2], e[3], e[4], i + 1));
  }

  // Cinco perfiles de DEMOSTRACIÓN con avatares ilustrados (sin fotos reales).
  // El administrador puede reemplazarlos y agregar más desde el panel.
  if (cuenta("barberos") === 0) {
    const insert = db.prepare(
      `INSERT INTO barberos (nombre, especialidad, descripcion, foto, horario_json, activo, orden)
       VALUES (?, ?, ?, ?, NULL, 1, ?)`,
    );
    const ejemplos: [string, string, string, string][] = [
      ["Barbero Demo 1", "Perfil de demostración", "Avatares ilustrados provisionales. Sustituir por fotografías reales desde el panel.", "/media/legends/avatars/barber-1.svg"],
      ["Barbero Demo 2", "Perfil de demostración", "Avatares ilustrados provisionales. Sustituir por fotografías reales desde el panel.", "/media/legends/avatars/barber-2.svg"],
      ["Barbero Demo 3", "Perfil de demostración", "Avatares ilustrados provisionales. Sustituir por fotografías reales desde el panel.", "/media/legends/avatars/barber-3.svg"],
      ["Barbero Demo 4", "Perfil de demostración", "Avatares ilustrados provisionales. Sustituir por fotografías reales desde el panel.", "/media/legends/avatars/barber-4.svg"],
      ["Barbero Demo 5", "Perfil de demostración", "Avatares ilustrados provisionales. Sustituir por fotografías reales desde el panel.", "/media/legends/avatars/barber-5.svg"],
    ];
    ejemplos.forEach((e, i) => insert.run(e[0], e[1], e[2], e[3], i + 1));
  }

  // Ajustes iniciales
  if (cuenta("ajustes") === 0) {
    const insert = db.prepare(`INSERT INTO ajustes (clave, valor) VALUES (?, ?)`);
    insert.run("reserva", JSON.stringify(negocio.reservasIniciales));
    insert.run("negocio", JSON.stringify(negocio.configNegocioInicial));
    insert.run("horario", JSON.stringify(negocio.horarioInicial as unknown as HorarioSemanal));
  }

  // Administrador
  if (cuenta("usuarios") === 0) {
    const usuario = process.env.ADMIN_USER || "admin";
    const provisional = !process.env.ADMIN_PASSWORD;
    const password = process.env.ADMIN_PASSWORD || "legends-admin";
    db.prepare(`INSERT INTO usuarios (usuario, hash, rol) VALUES (?, ?, 'admin')`).run(
      usuario,
      hashPassword(password),
    );
    if (provisional) {
      console.warn(
        `\n[LEGENDS BARBERSHOP] Se ha creado el administrador con una contraseña PROVISIONAL.\n` +
          `          Usuario: ${usuario}  Contraseña: ${password}\n` +
          `          Cámbiala con la variable ADMIN_PASSWORD antes de publicar.\n`,
      );
    }
  }
}

/**
 * Envoltorio tipado sobre `node:sqlite`. Sus tipos reales son muy estrechos
 * (`SQLInputValue` / `SQLOutputValue`) y obligarían a castear cada parámetro y
 * cada fila; aquí se centraliza ese límite en un solo sitio.
 */
export interface Consulta {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

export interface Conex {
  prepare(sql: string): Consulta;
  exec(sql: string): void;
  close(): void;
}

/**
 * `node:sqlite` devuelve filas con prototipo nulo, y React rechaza serializar
 * ese tipo de objetos al pasarlos de un Server Component a un Client Component
 * («Only plain objects … can be passed to Client Components»). Por eso toda
 * fila se copia a un objeto plano aquí, en un único sitio.
 */
function aPlano<T>(fila: T): T {
  return fila === null || fila === undefined ? fila : ({ ...(fila as object) } as T);
}

export function db(): Conex {
  if (!globalThis.__dbIbt) {
    const relativa = process.env.DB_PATH || "data/barberia.db";
    const ruta = path.isAbsolute(relativa) ? relativa : path.join(process.cwd(), relativa);
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    const cruda = new DatabaseSync(ruta);
    cruda.exec("PRAGMA journal_mode = WAL;");
    // Concurrent bookings must wait briefly instead of failing with SQLITE_BUSY.
    cruda.exec("PRAGMA busy_timeout = 10000;");
    cruda.exec("PRAGMA foreign_keys = ON;");
    cruda.exec(ESQUEMA);
    sembrar(cruda as unknown as Conex);
    // Se envuelve `prepare` para devolver siempre objetos planos.
    const instancia: Conex = {
      prepare(sql: string): Consulta {
        const stmt = cruda.prepare(sql);
        return {
          all: (...params: unknown[]) =>
            (stmt.all(...(params as never[])) as unknown[]).map((f) => aPlano(f)),
          get: (...params: unknown[]) => aPlano(stmt.get(...(params as never[])) as unknown),
          run: (...params: unknown[]) => stmt.run(...(params as never[])),
        };
      },
      exec: (sql: string) => cruda.exec(sql),
      close: () => cruda.close(),
    };
    globalThis.__dbIbt = instancia;
  }
  return globalThis.__dbIbt;
}
