/** Opaque booking tokens: only SHA-256 hashes are stored. */
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/server/db";

export type TokenKind = "manage" | "confirm" | "cancel" | "reminder";

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function newToken(): string {
  return randomBytes(24).toString("base64url");
}

export function createToken(
  bookingId: number,
  kind: TokenKind,
  minutesValid: number,
): string {
  const token = newToken();
  db()
    .prepare(
      `INSERT INTO tokens_reserva (cita_id, token_hash, tipo, expira_iso, creado_iso)
       VALUES (?, ?, ?, datetime('now', '+' || ? || ' minutes'), datetime('now'))`,
    )
    .run(bookingId, hash(token), kind, minutesValid);
  return token;
}

export function consumeToken(
  token: string,
  kind: TokenKind,
): { ok: true; citaId: number } | { ok: false; error: string } {
  const row = db()
    .prepare(
      `SELECT id, cita_id, expira_iso, usado_iso FROM tokens_reserva
       WHERE token_hash = ? AND tipo = ?`,
    )
    .get(hash(token), kind) as
    | { id: number; cita_id: number; expira_iso: string; usado_iso: string | null }
    | undefined;
  if (!row) return { ok: false, error: "Enlace no válido." };
  if (row.usado_iso) return { ok: false, error: "Este enlace ya fue utilizado." };
  if (row.expira_iso < new Date().toISOString().replace("T", " ").slice(0, 19)) {
    return { ok: false, error: "Este enlace ha vencido." };
  }
  db().prepare(`UPDATE tokens_reserva SET usado_iso = datetime('now') WHERE id = ?`).run(row.id);
  return { ok: true, citaId: row.cita_id };
}

export function tokenHash(token: string): string {
  return hash(token);
}
