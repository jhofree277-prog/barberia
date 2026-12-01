import type { Metadata } from "next";
import TablaBarberos from "@/components/admin/TablaBarberos";
import { listarBarberos } from "@/server/repos/barberos";
import { obtenerHorarioGlobal } from "@/server/repos/ajustes";

export const metadata: Metadata = { title: "Barberos — Panel LEGENDS BARBERSHOP" };

export default function Barberos() {
  const barberos = listarBarberos({ todos: true });
  const horarioGlobal = obtenerHorarioGlobal();
  return <TablaBarberos inicial={barberos} horarioGlobal={horarioGlobal} />;
}
