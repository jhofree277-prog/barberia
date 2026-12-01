/** Signature verification for WhatsApp Cloud API webhooks. */
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifies X-Hub-Signature-256: sha256=<hex>.
 * Returns false when the app secret is not configured, so no webhook can be
 * trusted without a real Meta integration.
 */
export function verifyWhatsAppSignature(raw: string, signature: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !signature?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const received = signature.slice(7);
  if (expected.length !== received.length) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex"));
}

/** Handles the initial GET verification handshake from Meta. */
export function verifyWebhookChallenge(
  mode: string | null,
  token: string | null,
  challenge: string | null,
): string | null {
  const configured = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!configured || mode !== "subscribe" || token !== configured) return null;
  return challenge;
}
