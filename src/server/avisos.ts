/**
 * Avisos externos (WhatsApp Business / correo vía webhook configurable).
 * Regla: si NO hay webhook configurado, no se envía nada y la interfaz nunca
 * afirma que se envió una notificación.
 */

export interface AvisoReserva {
  codigo: string;
  cliente: string;
  telefono: string;
  email?: string | null;
  servicio: string;
  barbero: string;
  inicio_iso: string;
  precio_cents: number;
}

export function webhookConfigurado(): boolean {
  return Boolean(process.env.NOTIFICATIONS_WEBHOOK_URL);
}

export async function avisarReserva( datos: AvisoReserva): Promise<{ enviado: boolean; motivo: string }> {
  const url = process.env.NOTIFICATIONS_WEBHOOK_URL;
  if (!url) return { enviado: false, motivo: "webhook_no_configurado" };
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ evento: "reserva.creada", ...datos }),
      signal: AbortSignal.timeout(5000),
    });
    return { enviado: r.ok, motivo: r.ok ? "ok" : `http_${r.status}` };
  } catch {
    return { enviado: false, motivo: "error_red" };
  }
}
