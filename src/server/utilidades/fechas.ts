/** Utilidades de fecha/hora en hora local del negocio (sin zonas horarias). */

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 'YYYY-MM-DD' de hoy en hora local. */
export function hoyISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 'HH:mm' de ahora en hora local. */
export function ahoraHM(d: Date = new Date()): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 'YYYY-MM-DDTHH:mm' en hora local. */
export function datetimeLocal(d: Date): string {
  return `${hoyISO(d)}T${ahoraHM(d)}`;
}

export function combinar(fechaISO: string, hm: string): string {
  return `${fechaISO}T${hm}`;
}

export function parseLocal(iso: string): Date {
  const [fecha, hm = "00:00"] = iso.split("T");
  const [y, m, d] = fecha.split("-").map(Number);
  const [hh, mi] = hm.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mi || 0, 0, 0);
}

export function sumarDias(fechaISO: string, dias: number): string {
  const d = parseLocal(fechaISO);
  d.setDate(d.getDate() + dias);
  return hoyISO(d);
}

/** 0 = domingo … 6 = sábado. */
export function diaSemana(fechaISO: string): number {
  return parseLocal(fechaISO).getDay();
}

export function minutosDe(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function hmDe(minutos: number): string {
  return `${pad2(Math.floor(minutos / 60))}:${pad2(minutos % 60)}`;
}

export function esFechaISO(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseLocal(s);
  return hoyISO(d) === s;
}

export function esHM(s: unknown): s is string {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** '12 mar' a partir de 'YYYY-MM-DD…' (hora local). */
export function fechaTexto(iso: string): string {
  const [, m, d] = iso.split("T")[0].split("-").map(Number);
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${meses[(m || 1) - 1] ?? ""}`;
}

/** 'HH:mm' de un ISO local completo. */
export function horaTexto(iso: string): string {
  return iso.split("T")[1]?.slice(0, 5) ?? "";
}

/** Diferencia en horas entre un instante local y ahora. */
export function horasDesdeAhora(isoLocal: string): number {
  return (parseLocal(isoLocal).getTime() - Date.now()) / 3_600_000;
}
