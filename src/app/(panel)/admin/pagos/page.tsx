import type { Metadata } from "next";
import TablaPagos from "@/components/admin/TablaPagos";
import { listarPagos, resumenIngresos } from "@/server/repos/pagos";
import { combinar, hoyISO, sumarDias } from "@/server/utilidades/fechas";

export const metadata: Metadata = { title: "Pagos — Panel LEGENDS BARBERSHOP" };

export default function Pagos() {
  const desde = combinar(sumarDias(hoyISO(), -90), "00:00");
  const hasta = combinar(sumarDias(hoyISO(), 1), "00:00");
  const pagos = listarPagos({ desde, hasta });
  const resumen = resumenIngresos(desde, hasta);
  return <TablaPagos pagos={pagos} resumen={resumen} />;
}
