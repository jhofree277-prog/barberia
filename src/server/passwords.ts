/** Hash de contraseñas con scrypt (nativo de Node, sin dependencias). */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const N = 16384;
const R = 8;
const P = 1;
const LONGITUD = 64;
const MAXMEM = 64 * 1024 * 1024;

export function hashPassword(texto: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(texto, salt, LONGITUD, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verificarPassword(texto: string, guardado: string): boolean {
  try {
    const [algoritmo, n, r, p, saltB64, hashB64] = guardado.split("$");
    if (algoritmo !== "scrypt" || !saltB64 || !hashB64) return false;
    const esperado = Buffer.from(hashB64, "base64");
    const obtenido = scryptSync(texto, Buffer.from(saltB64, "base64"), esperado.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: MAXMEM,
    });
    return timingSafeEqual(esperado, obtenido);
  } catch {
    return false;
  }
}

export function tokenSesion(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
