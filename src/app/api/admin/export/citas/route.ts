import { NextResponse } from "next/server";
import { exigirAdmin } from "@/server/proteccion-admin";
import { listarCitas } from "@/server/repos/citas";
import { generarCSV } from "@/server/csv";
import { combinar, hoyISO, sumarDias } from "@/server/utilidades/fechas";

/** Exportación CSV de citas (celdas que empiezan por = + - @ quedan neutralizadas). */
export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") || combinar(sumarDias(hoyISO(), -30), "00:00");
  const hasta = url.searchParams.get("hasta") || combinar(sumarDias(hoyISO(), 1), "00:00");

  const citas = listarCitas({ desde, hasta });
  const filas: unknown[][] = [
    ["codigo", "inicio", "fin", "estado", "cliente", "telefono", "email", "servicio", "barbero", "precio_eur", "pagado_eur", "origen"],
    ...citas.map((c) => [
      c.codigo,
      c.inicio_iso.replace("T", " "),
      c.fin_iso.replace("T", " "),
      c.estado,
      c.cliente_nombre,
      c.cliente_telefono,
      c.cliente_email ?? "",
      c.servicio_nombre,
      c.barbero_nombre,
      (c.precio_cents / 100).toFixed(2).replace(".", ","),
      (c.pagado_cents / 100).toFixed(2).replace(".", ","),
      c.origen,
    ]),
  ];
  const csv = generarCSV(filas);
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="citas-${desde.slice(0, 10)}_${hasta.slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
