/** Catálogo de la galería (fotos locales de public/media). */

export type CategoriaGaleria = "cortes" | "barba" | "oficio";

export interface FotoGaleria {
  slug: string;
  alt: string;
  categoria: CategoriaGaleria;
}

export const CATEGORIAS: { id: CategoriaGaleria | "todos"; texto: string }[] = [
  { id: "todos", texto: "Todo" },
  { id: "cortes", texto: "Cortes" },
  { id: "barba", texto: "Barba" },
  { id: "oficio", texto: "Oficio" },
];

export const GALERIA: FotoGaleria[] = [
  { slug: "corte-02", alt: "Degradado fade visto desde la nuca", categoria: "cortes" },
  { slug: "corte-01", alt: "Perfil de corte con barba trabajada", categoria: "barba" },
  { slug: "corte-04", alt: "Retrato editorial con corte limpio", categoria: "cortes" },
  { slug: "detalle-tijeras", alt: "Tijeras y peine de acero inoxidable", categoria: "oficio" },
  { slug: "corte-03", alt: "Barba negra de trazo limpio", categoria: "barba" },
  { slug: "corte-06", alt: "Retrato en blanco y negro de un joven", categoria: "cortes" },
  { slug: "corte-08", alt: "Barbero trabajando con tijera de adelgazar", categoria: "oficio" },
  { slug: "corte-05", alt: "Retrato con camisa negra y corte estructurado", categoria: "cortes" },
  { slug: "corte-09", alt: "Corte de pelo en la silla del barbero", categoria: "cortes" },
  { slug: "detalle-herramientas", alt: "Tijeras, peine y herramientas sobre pizarra", categoria: "oficio" },
  { slug: "corte-07", alt: "Detalle de corte masculino en progreso", categoria: "cortes" },
];

export function srcFoto(slug: string, ancho: 800 | 1600): string {
  return `/media/${slug}-${ancho}.webp`;
}

/**
 * Cinco perfiles de demostración para la portada mientras el negocio no
 * registre fotos reales de su equipo. No son personas reales: son avatares
 * ilustrados provisionales (public/media/legends/avatars/README.md).
 */
export interface BarberoDemo {
  id: string;
  nombre: string;
  especialidad: string;
  descripcion: string;
  avatar: string;
}

export const BARBEROS_DEMO: BarberoDemo[] = [
  {
    id: "demo-1",
    nombre: "Perfil de ejemplo 01",
    especialidad: "Corte y estilo",
    descripcion: "Retrato ilustrado provisional. Sustituible por un barbero real desde el panel.",
    avatar: "/media/legends/avatars/barber-1.svg",
  },
  {
    id: "demo-2",
    nombre: "Perfil de ejemplo 02",
    especialidad: "Barba y navaja",
    descripcion: "Retrato ilustrado provisional. Sustituible por un barbero real desde el panel.",
    avatar: "/media/legends/avatars/barber-2.svg",
  },
  {
    id: "demo-3",
    nombre: "Perfil de ejemplo 03",
    especialidad: "Fade y perfilado",
    descripcion: "Retrato ilustrado provisional. Sustituible por un barbero real desde el panel.",
    avatar: "/media/legends/avatars/barber-3.svg",
  },
  {
    id: "demo-4",
    nombre: "Perfil de ejemplo 04",
    especialidad: "Asesoría de imagen",
    descripcion: "Retrato ilustrado provisional. Sustituible por un barbero real desde el panel.",
    avatar: "/media/legends/avatars/barber-4.svg",
  },
  {
    id: "demo-5",
    nombre: "Perfil de ejemplo 05",
    especialidad: "Acabados premium",
    descripcion: "Retrato ilustrado provisional. Sustituible por un barbero real desde el panel.",
    avatar: "/media/legends/avatars/barber-5.svg",
  },
];
