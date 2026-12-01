import type { Metadata } from "next";
import AgendaCitas from "@/components/admin/AgendaCitas";
import { listarServicios } from "@/server/repos/servicios";
import { listarBarberos } from "@/server/repos/barberos";
import { adminActual } from "@/server/proteccion-admin";

export const metadata: Metadata = { title: "Agenda — Panel LEGENDS BARBERSHOP" };

export default async function Agenda() {
  await adminActual(); // el layout ya exige sesión; aquí solo se cargan datos
  const servicios = listarServicios();
  const barberos = listarBarberos({ todos: true });
  return <AgendaCitas servicios={servicios} barberos={barberos} />;
}
