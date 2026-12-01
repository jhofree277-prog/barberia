/**
 * Autenticación del panel:
 *  - contraseña con hash scrypt (nunca en claro, nunca en el frontend),
 *  - sesión en cookie HttpOnly + SameSite=Lax con token aleatorio (se guarda
 *    solo su hash SHA-256),
 *  - límite de intentos de login por IP+usuario,
 *  - comprobación de Origin en peticiones mutantes (CSRF).
 */
import { db } from "@/server/db";
import { hashPassword, hashToken, tokenSesion, verificarPassword } from "@/server/passwords";
import { datetimeLocal } from "@/server/utilidades/fechas";

export const NOMBRE_COOKIE = "ibt_sesion";
const DURACION_SESION_DIAS = 7;
const MAX_INTENTOS = 5;
const VENTANA_MINUTOS = 15;

export interface UsuarioAdmin {
  id: number;
  usuario: string;
  rol: string;
}

export function ipDe(peticion: Request): string {
  const xf = peticion.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0].trim();
  return peticion.headers.get("x-real-ip") || "local";
}

export function verificarOrigin(peticion: Request): boolean {
  const origin = peticion.headers.get("origin");
  if (!origin) return true; // cliente sin navegador (pruebas); SameSite cubre el resto
  const host = peticion.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function intentosRecientes(ip: string, usuario: string): number {
  const desde = datetimeLocal(new Date(Date.now() - VENTANA_MINUTOS * 60_000));
  const fila = db()
    .prepare(
      `SELECT COUNT(*) AS n FROM intentos_login
       WHERE ip = ? AND usuario = ? AND exito = 0 AND iso >= ?`,
    )
    .get(ip, usuario, desde) as { n: number };
  return fila.n;
}

function registrarIntento(ip: string, usuario: string, exito: boolean): void {
  db()
    .prepare(`INSERT INTO intentos_login (ip, usuario, exito, iso) VALUES (?, ?, ?, ?)`)
    .run(ip, usuario, exito ? 1 : 0, datetimeLocal(new Date()));
}

function crearSesion(usuarioId: number): string {
  const token = tokenSesion();
  const ahora = new Date();
  db()
    .prepare(`INSERT INTO sesiones (token_hash, usuario_id, creado_iso, expira_iso) VALUES (?, ?, ?, ?)`)
    .run(
      hashToken(token),
      usuarioId,
      datetimeLocal(ahora),
      datetimeLocal(new Date(ahora.getTime() + DURACION_SESION_DIAS * 86_400_000)),
    );
  return token;
}

export function destruirSesion(token: string): void {
  db().prepare(`DELETE FROM sesiones WHERE token_hash = ?`).run(hashToken(token));
}

export type ResultadoLogin =
  | { ok: true; token: string; usuario: UsuarioAdmin }
  | { ok: false; motivo: "credenciales" | "bloqueado" };

export function autenticar(usuario: string, password: string, ip: string): ResultadoLogin {
  const limpio = usuario.trim().toLowerCase();
  if (intentosRecientes(ip, limpio) >= MAX_INTENTOS) {
    return { ok: false, motivo: "bloqueado" };
  }
  const fila = db().prepare(`SELECT * FROM usuarios WHERE usuario = ?`).get(limpio) as
    | { id: number; usuario: string; hash: string; rol: string }
    | undefined;
  const valido = fila ? verificarPassword(password, fila.hash) : verificarPassword(password, "scrypt$1$1$1$AA==$AA==");
  if (!fila || !valido) {
    registrarIntento(ip, limpio, false);
    return { ok: false, motivo: "credenciales" };
  }
  registrarIntento(ip, limpio, true);
  db().prepare(`DELETE FROM intentos_login WHERE ip = ? AND usuario = ?`).run(ip, limpio);
  const token = crearSesion(fila.id);
  return { ok: true, token, usuario: { id: fila.id, usuario: fila.usuario, rol: fila.rol } };
}

export function usuarioDeToken(token: string | undefined | null): UsuarioAdmin | null {
  if (!token) return null;
  const fila = db()
    .prepare(
      `SELECT u.id, u.usuario, u.rol FROM sesiones s
       JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.token_hash = ? AND s.expira_iso >= ?`,
    )
    .get(hashToken(token), datetimeLocal(new Date())) as unknown as UsuarioAdmin | undefined;
  return fila ?? null;
}

/** Cambio de contraseña del administrador (para no depender del .env). */
export function cambiarPassword(
  usuarioId: number,
  passwordActual: string,
  passwordNuevo: string,
): { ok: boolean; error?: string } {
  const fila = db().prepare(`SELECT * FROM usuarios WHERE id = ?`).get(usuarioId) as
    | { id: number; usuario: string; hash: string }
    | undefined;
  if (!fila) return { ok: false, error: "Usuario no encontrado." };
  if (!verificarPassword(passwordActual, fila.hash)) return { ok: false, error: "La contraseña actual no es correcta." };
  if (passwordNuevo.length < 8) return { ok: false, error: "La nueva contraseña debe tener al menos 8 caracteres." };
  db().prepare(`UPDATE usuarios SET hash = ? WHERE id = ?`).run(hashPassword(passwordNuevo), usuarioId);
  return { ok: true };
}
