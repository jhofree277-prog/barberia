/**
 * WhatsApp notifications.
 *
 * No message is claimed as "sent" unless a real WhatsApp Cloud API response
 * is received. Without credentials we only record a manual wa.me link.
 */
import { db } from "@/server/db";
import { getBusinessConfig } from "@/server/config";

export interface BookingNotification {
  code: string;
  customer: string;
  phone: string;
  service: string;
  barber: string;
  date: string;
  time: string;
  status: string;
  manageUrl?: string;
  confirmUrl?: string;
}

function log(
  bookingId: number | null,
  channel: "whatsapp" | "webhook" | "manual_link",
  event: string,
  payload: unknown,
  status: string,
  error: string | null = null,
): void {
  db()
    .prepare(
      `INSERT INTO notificaciones (cita_id, canal, evento, payload, estado, error, creado_iso)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
    )
    .run(bookingId, channel, event, JSON.stringify(payload), status, error);
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("51") && digits.length === 11 ? digits : digits;
}

export function waLink(phone: string, message: string): string {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`;
}

function newRequestMessage(n: BookingNotification): string {
  return [
    "*Nueva solicitud — Legends Barbershop*",
    `Cliente: ${n.customer}`,
    `Celular: ${n.phone}`,
    `Servicio: ${n.service}`,
    `Barbero: ${n.barber}`,
    `Fecha: ${n.date} ${n.time}`,
    `Estado: ${n.status}`,
    n.manageUrl ? `Gestionar: ${n.manageUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function customerConfirmMessage(n: BookingNotification): string {
  return [
    `Hola ${n.customer}, recibimos tu solicitud en *Legends Barbershop*.`,
    `Servicio: ${n.service}`,
    `Barbero: ${n.barber}`,
    `Fecha: ${n.date} ${n.time}`,
    `Estado: ${n.status}`,
    n.confirmUrl
      ? `Confirma tu cita en los próximos ${getBusinessConfig().confirmationWindowMin} minutos aquí: ${n.confirmUrl}`
      : "",
    n.manageUrl ? `Gestionar/cancelar: ${n.manageUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export interface NotificationResult {
  sent: boolean;
  mode: "cloud_api" | "manual_link";
  businessLink: string;
  customerLink: string;
}

/**
 * Creates the manual links and records them. Cloud API sending is delegated to
 * a server-only integration that must be configured with real Meta credentials.
 */
export function prepareBookingNotifications(
  n: BookingNotification,
  bookingId: number | null,
): NotificationResult {
  const businessPhone = getBusinessConfig().whatsappNumber;
  const businessLink = waLink(businessPhone, newRequestMessage(n));
  const customerLink = waLink(n.phone, customerConfirmMessage(n));
  log(bookingId, "manual_link", "booking_request_business", { link: businessLink }, "prepared");
  log(bookingId, "manual_link", "booking_request_customer", { link: customerLink }, "prepared");
  return { sent: false, mode: "manual_link", businessLink, customerLink };
}

export type WhatsAppEvent =
  | "confirmation"
  | "rejection"
  | "reschedule"
  | "reminder"
  | "cancellation";

export function manualMessageLink(
  phone: string,
  event: WhatsAppEvent,
  n: BookingNotification,
  bookingId: number | null,
): string {
  const messages: Record<WhatsAppEvent, string> = {
    confirmation: `Tu cita en Legends Barbershop está CONFIRMADA. ${n.service} con ${n.barber}, ${n.date} ${n.time}. Código ${n.code}.`,
    rejection: `Tu solicitud en Legends Barbershop fue rechazada. Código ${n.code}. Contáctanos para elegir otro horario.`,
    reschedule: `Tu cita en Legends Barbershop fue reprogramada: ${n.date} ${n.time}. Código ${n.code}.`,
    reminder: `Recordatorio: tienes cita en Legends Barbershop hoy ${n.time} con ${n.barber}. Responde CONFIRMAR o CANCELAR. Código ${n.code}.`,
    cancellation: `Tu cita en Legends Barbershop fue cancelada. Código ${n.code}.`,
  };
  const link = waLink(phone, messages[event]);
  log(bookingId, "manual_link", event, { link }, "prepared");
  return link;
}

/**
 * Placeholder for the real Cloud API call. It intentionally does not fake a
 * delivery. Implement only when WHATSAPP_ACCESS_TOKEN and
 * WHATSAPP_PHONE_NUMBER_ID are configured on the server.
 */
export async function sendCloudApiMessage(
  _to: string,
  _message: string,
): Promise<{ sent: false; error: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    return { sent: false, error: "WhatsApp Cloud API no configurada." };
  }
  // Real implementation should POST to the Graph API here and log the result.
  return { sent: false, error: "Integración Cloud API pendiente de credenciales válidas." };
}
