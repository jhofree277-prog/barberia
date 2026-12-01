/** Formateadores compartidos (moneda y hora local del negocio: Ica, Perú). */
const pen = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

/**
 * Importe de dinero en soles peruanos (S/). El 0 aquí es un importe real y se
 * escribe «S/ 0.00»: es la caja del negocio, no un precio de catálogo.
 */
export function soles(cents: number): string {
  return pen.format((Number.isFinite(cents) ? cents : 0) / 100);
}

/**
 * Precio de catálogo en soles. Un 0 **no** es «gratis» ni «S/ 0.00»: significa
 * que el servicio se cotiza según el trabajo (p. ej. un tinte), así que se
 * muestra como «A cotizar».
 */
export function precio(cents: number): string {
  return cents ? pen.format(cents / 100) : "A cotizar";
}

export function parseLocal(iso: string): Date {
  const [fecha, hm = "00:00"] = iso.split("T");
  const [y, m, d] = fecha.split("-").map(Number);
  const [hh, mi] = hm.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mi || 0);
}

export function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseLocal(iso));
}

export function fechaMedia(iso: string): string {
  return new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short" }).format(
    parseLocal(iso),
  );
}

export function hora(iso: string): string {
  return iso.split("T")[1]?.slice(0, 5) ?? "";
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
