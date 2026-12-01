/** Límite de peticiones por IP para la reserva pública (en memoria, por instancia). */
const registros = new Map<string, number[]>();

export function limitar(ip: string, maximo = 8, ventanaMin = 10): boolean {
  const ahora = Date.now();
  const ventana = ventanaMin * 60_000;
  const lista = (registros.get(ip) || []).filter((t) => ahora - t < ventana);
  if (lista.length >= maximo) {
    registros.set(ip, lista);
    return false;
  }
  lista.push(ahora);
  registros.set(ip, lista);
  if (registros.size > 5000) registros.clear();
  return true;
}
