/** Exportación CSV segura: neutraliza celdas que podrían interpretarse como fórmulas. */

export function neutralizarCelda(valor: unknown): string {
  const texto = String(valor ?? "");
  return /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
}

function entrecomillar(texto: string): string {
  return /[",\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Genera un CSV con BOM (para Excel) a partir de filas de celdas. */
export function generarCSV(filas: unknown[][]): string {
  const lineas = filas.map((fila) => fila.map((c) => entrecomillar(neutralizarCelda(c))).join(";"));
  return "\uFEFF" + lineas.join("\r\n");
}
