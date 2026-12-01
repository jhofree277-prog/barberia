import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { verifyWebhookChallenge, verifyWhatsAppSignature } from "@/server/whatsapp-webhook";

/**
 * WhatsApp Business Cloud API webhook.
 * GET = Meta verification handshake (requires WHATSAPP_VERIFY_TOKEN).
 * POST = signed inbound messages. Invalid signatures are rejected before any
 * booking state is touched. No credentials => no simulated confirmations.
 */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const challenge = verifyWebhookChallenge(
    p.get("hub.mode"),
    p.get("hub.verify_token"),
    p.get("hub.challenge"),
  );
  if (challenge === null) return NextResponse.json({ ok: false }, { status: 403 });
  return new NextResponse(challenge, { status: 200, headers: { "content-type": "text/plain" } });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWhatsAppSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ ok: false, error: "Firma no válida." }, { status: 401 });
  }
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }

  const entradas = (payload as { entry?: unknown[] }).entry ?? [];
  for (const entrada of entradas) {
    const cambios = (entrada as { changes?: unknown[] }).changes ?? [];
    for (const cambio of cambios) {
      const value = (cambio as { value?: Record<string, unknown> }).value ?? {};
      const eventId = (value as { id?: string }).id;
      if (eventId) {
        db()
          .prepare(
            `INSERT OR IGNORE INTO notificaciones (cita_id, canal, evento, payload, estado, creado_iso)
             VALUES (NULL, 'webhook', ?, ?, 'received', datetime('now'))`,
          )
          .run("whatsapp_inbound", JSON.stringify({ eventId }));
      }
      // Real message → booking-confirmation mapping is implemented only when a
      // verified Cloud API integration and token-to-phone binding exist.
      // Never mark a booking as confirmed from an unverified source.
    }
  }
  return NextResponse.json({ ok: true });
}
