/** Esquemas Zod compartidos (validación de cliente y servidor). */
import { z } from "zod";

export const esquemaReserva = z.object({
  servicioId: z.coerce.number().int().positive(),
  barberoId: z.coerce
    .number()
    .int()
    .positive()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida"),
  nombre: z.string().trim().min(2, "Indica tu nombre").max(80),
  telefono: z
    .string()
    .trim()
    .min(7, "Indica un teléfono válido")
    .max(20)
    .regex(/^\+?[\d\s()-]+$/, "Teléfono no válido"),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v), "El correo no es válido")
    .optional()
    .default(""),
  notas: z.string().trim().max(500).optional().default(""),
  consentimiento: z
    .union([z.boolean(), z.literal("true"), z.literal("on")])
    .transform((v) => v === true || v === "true" || v === "on"),
  /** Campo trampa antirrobots: debe venir vacío. */
  trampa: z.string().max(50).optional().default(""),
});

export type DatosReservaCliente = z.infer<typeof esquemaReserva>;

export const esquemaLogin = z.object({
  usuario: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(200),
});

/* ------------------------- Esquemas del panel de administración ------------------------- */

const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const isoMinuto = z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/);

export const esquemaServicioAdmin = z.object({
  nombre: z.string().trim().min(2).max(60),
  descripcion: z.string().trim().max(240).default(""),
  duracion_min: z.coerce.number().int().min(5).max(240),
  precio_cents: z.coerce.number().int().min(0).max(1_000_000),
  categoria: z.string().trim().min(2).max(40),
  activo: z.boolean().default(true),
  orden: z.coerce.number().int().min(0).max(999).default(0),
});

export const esquemaBarberoAdmin = z.object({
  nombre: z.string().trim().min(2).max(60),
  especialidad: z.string().trim().max(80).default(""),
  descripcion: z.string().trim().max(200).default(""),
  foto: z.string().max(200).nullable().default(null),
  horario_json: z
    .string()
    .nullable()
    .default(null)
    .refine((v) => v === null || (() => { try { JSON.parse(v); return true; } catch { return false; } })(), "Horario con JSON inválido"),
  activo: z.boolean().default(true),
  orden: z.coerce.number().int().min(0).max(999).default(0),
});

export const esquemaCitaAdmin = z.object({
  servicioId: z.coerce.number().int().positive(),
  barberoId: z.coerce.number().int().positive(),
  inicioISO: isoMinuto,
  clienteNombre: z.string().trim().min(2).max(80),
  clienteTelefono: z.string().trim().min(7).max(20),
  clienteEmail: z.string().trim().max(120).default(""),
  notas: z.string().trim().max(500).default(""),
  estado: z
    .enum([
      "pendiente_cliente",
      "pendiente_admin",
      "confirmada",
      "rechazada",
      "cancelada",
      "atendida",
      "no_show",
      "expirada",
    ])
    .default("pendiente_admin"),
});

export const esquemaMoverCita = z.object({
  estado: z
    .enum([
      "pendiente_cliente",
      "pendiente_admin",
      "confirmada",
      "rechazada",
      "cancelada",
      "atendida",
      "no_show",
      "expirada",
    ])
    .optional(),
  barberoId: z.coerce.number().int().positive().optional(),
  inicioISO: isoMinuto.optional(),
  servicioId: z.coerce.number().int().positive().optional(),
  notas: z.string().trim().max(500).nullable().optional(),
});

export const esquemaPagoAdmin = z.object({
  citaId: z.coerce.number().int().positive(),
  importeCents: z.coerce.number().int().min(1).max(1_000_000),
  metodo: z.enum(["efectivo", "tarjeta", "yape", "plin", "otro"]),
  fechaISO: isoMinuto,
  nota: z.string().trim().max(200).default(""),
});

export const esquemaTramo = z.object({
  activo: z.boolean(),
  desde: hm,
  hasta: hm,
  descansos: z.array(z.object({ desde: hm, hasta: hm })).max(6),
});

export const esquemaAjustesAdmin = z.object({
  antelacionMinHoras: z.coerce.number().int().min(0).max(48),
  diasReservables: z.coerce.number().int().min(1).max(365),
  intervaloMin: z.coerce.number().int().min(5).max(120),
  confirmationWindowMin: z.coerce.number().int().min(1).max(1440).default(15),
  holdMinutes: z.coerce.number().int().min(1).max(1440).default(15),
  gracePeriodMin: z.coerce.number().int().min(0).max(240).default(10),
  reminderHoursBefore: z.coerce.number().int().min(1).max(168).default(2),
  whatsappNumber: z.string().trim().max(30).default("51958357436"),
  address: z.string().trim().max(200).default("Calle Bolívar #235"),
  addressReference: z.string().trim().max(200).default("Frente a la Catedral de la Plaza de Armas"),
  city: z.string().trim().max(80).default("Ica"),
  country: z.string().trim().max(80).default("PE"),
  mapsUrl: z.string().trim().max(500).default(""),
  logoUrl: z.string().trim().max(300).default(""),
  noShowRestrictionCount: z.coerce.number().int().min(1).max(50).default(3),
  horario: z.record(z.string(), esquemaTramo),
});

export const esquemaClienteAdmin = z.object({
  nombre: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().max(120).nullable().optional(),
  notas: z.string().trim().max(1000).nullable().optional(),
});

export const esquemaPerfilAdmin = z.object({
  passwordActual: z.string().min(1).max(200),
  passwordNueva: z.string().min(8).max(200),
});

export const esquemaDiaNoLaborable = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  barberoId: z.coerce.number().int().positive().nullable().default(null),
  motivo: z.string().trim().max(120).default(""),
});
