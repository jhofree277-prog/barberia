/**
 * Datos del negocio: **LEGENDS BARBERSHOP** (Ica, Perú).
 *
 * La dirección, el teléfono, las sedes y el horario provienen de la propia ficha
 * del negocio. Lo que no está confirmado se deja vacío y no se muestra: esta web
 * no inventa direcciones, opiniones ni cifras. Todo se puede sobrescribir con
 * variables de entorno o desde el panel (Ajustes); ver README.md.
 */
export const negocio = {
  nombre: "LEGENDS BARBERSHOP",
  /** Nombre corto para espacios reducidos (títulos, cabecera móvil). */
  nombreCorto: "LEGENDS",
  nombreLargo: "Legends Barbershop — Barbería en Ica, Perú",
  lema: "Estilo que deja huella.",

  /** Año de referencia provisional: se configura desde el panel. */
  fundacion: 2024,

  /** Resource for the original logo is configurable from the admin panel. */
  logo: "/media/legends/logo.svg",
  logoAncho: 176,
  logoAlto: 77,
  portada: "/media/legends/hero.jpg",
  ogImagen: "/media/legends/og-legends.jpg",
  ogAncho: 1200,
  ogAlto: 630,

  /** Address extracted from the attached Instagram stories. */
  ubicacion: {
    direccion: process.env.DIRECCION || "Calle Bolívar #235",
    ciudad: process.env.CIUDAD || "Ica",
    pais: process.env.PAIS || "PE",
    mapaUrl:
      process.env.MAPA_URL ||
      "https://www.google.com/maps/search/?api=1&query=Legends+Barbershop+Calle+Bolivar+235+Ica+Peru",
    nota:
      process.env.NOTA_UBICACION ||
      "Frente a la Catedral de la Plaza de Armas, Ica.",
  },

  sedes: [
    {
      nombre: "Legends Barbershop",
      direccion: "Calle Bolívar #235",
      referencia: "Frente a la Catedral de la Plaza de Armas",
      mapaUrl:
        "https://www.google.com/maps/search/?api=1&query=Legends+Barbershop+Calle+Bolivar+235+Ica+Peru",
    },
  ],

  /** Official WhatsApp number supplied by the owner. */
  contacto: {
    whatsapp: process.env.WHATSAPP_NUMERO || "51958357436",
    instagram: process.env.INSTAGRAM_URL || "",
    tiktok: process.env.TIKTOK_URL || "",
    telefono: process.env.TELEFONO || "+51 958 357 436",
    email: process.env.EMAIL_CONTACTO || "",
  },

  /**
   * Horario inicial de la agenda (se replica en la BD al arrancar). Es el horario
   * de atención de la sede Centro; se ajusta desde el panel → Ajustes.
   */
  horarioInicial: {
    0: { activo: false, desde: "10:00", hasta: "21:00", descansos: [] as { desde: string; hasta: string }[] }, // domingo (cerrado)
    1: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, // lunes
    2: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] },
    3: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] },
    4: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] },
    5: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] },
    6: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, // sábado
  },

  /** Reglas de reserva iniciales (ajustables desde el panel → Ajustes). */
  reservasIniciales: {
    antelacionMinHoras: 2,
    diasReservables: 30,
    intervaloMin: 50,
  },

  /** Configuración del módulo anti-reservas falsas y WhatsApp. */
  configNegocioInicial: {
    antelacionMinHoras: 2,
    diasReservables: 30,
    intervaloMin: 50,
    confirmationWindowMin: 15,
    holdMinutes: 15,
    gracePeriodMin: 10,
    reminderHoursBefore: 2,
    whatsappNumber: "51958357436",
    address: "Calle Bolívar #235",
    addressReference: "Frente a la Catedral de la Plaza de Armas",
    city: "Ica",
    country: "PE",
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Legends+Barbershop+Calle+Bolivar+235+Ica+Peru",
    logoUrl: "/media/legends/logo.svg",
    noShowRestrictionCount: 3,
  },

  seo: {
    /** Dominio público real. Sustitúyelo al publicar (o define SITE_URL). */
    url: process.env.SITE_URL || "http://localhost:3000",
    titulo: "Legends Barbershop — Barbería premium en Ica | Reserva tu cita",
    descripcion:
      "Legends Barbershop en Ica. Cortes, barba y estilo con la mejor experiencia. Reserva tu cita por WhatsApp en segundos.",
    /** Hasta tener un dominio real, la web se mantiene fuera de buscadores. */
    noindex: process.env.SEO_INDEX !== "1",
  },
} as const;
