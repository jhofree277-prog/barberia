/** Tipos compartidos entre la capa de datos y la presentación. */

export type EstadoCita =
  | "pendiente_cliente"
  | "pendiente_admin"
  | "confirmada"
  | "rechazada"
  | "cancelada"
  | "atendida"
  | "no_show"
  | "expirada";
export type MetodoPago = "efectivo" | "tarjeta" | "yape" | "plin" | "otro";

export interface Servicio {
  id: number;
  nombre: string;
  descripcion: string;
  duracion_min: number;
  precio_cents: number;
  categoria: string;
  activo: number;
  orden: number;
}

export interface TramoHorario {
  activo: boolean;
  desde: string;
  hasta: string;
  descansos: { desde: string; hasta: string }[];
}

/** Claves: "0" (domingo) … "6" (sábado). */
export type HorarioSemanal = Record<string, TramoHorario>;

export interface Barbero {
  id: number;
  nombre: string;
  especialidad: string;
  descripcion: string;
  foto: string | null;
  /** null = sigue el horario global del negocio. */
  horario_json: string | null;
  activo: number;
  orden: number;
}

export interface Cliente {
  id: number;
  nombre: string;
  telefono: string;
  email: string | null;
  notas: string | null;
  creado_iso: string;
}

export interface Cita {
  id: number;
  codigo: string;
  servicio_id: number;
  barbero_id: number;
  cliente_id: number;
  inicio_iso: string;
  fin_iso: string;
  duracion_min: number;
  precio_cents: number;
  estado: EstadoCita;
  origen: string;
  notas: string | null;
  creado_iso: string;
}

export interface Pago {
  id: number;
  cita_id: number;
  importe_cents: number;
  metodo: MetodoPago;
  fecha_iso: string;
  nota: string | null;
  creado_iso: string;
}

export interface DiaNoLaborable {
  id: number;
  fecha: string;
  barbero_id: number | null;
  motivo: string | null;
}

export interface AjustesReserva {
  antelacionMinHoras: number;
  diasReservables: number;
  intervaloMin: number;
  confirmationWindowMin: number;
  holdMinutes: number;
  gracePeriodMin: number;
  reminderHoursBefore: number;
  whatsappNumber: string;
  address: string;
  addressReference: string;
  city: string;
  country: string;
  mapsUrl: string;
  logoUrl: string;
  noShowRestrictionCount: number;
}

/** Configuración extendida del negocio (compatible con business_settings de Supabase). */
export type AjustesNegocio = AjustesReserva;

/** Cita enriquecida para listados del panel y del cliente. */
export interface CitaCompleta extends Cita {
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_email: string | null;
  servicio_nombre: string;
  barbero_nombre: string;
  pagado_cents: number;
}
