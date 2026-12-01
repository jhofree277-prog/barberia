import type { Metadata } from "next";
import TablaServicios from "@/components/admin/TablaServicios";
import { listarServicios } from "@/server/repos/servicios";

export const metadata: Metadata = { title: "Servicios — Panel LEGENDS BARBERSHOP" };

export default function Servicios() {
  const servicios = listarServicios({ todos: true });
  return <TablaServicios inicial={servicios} />;
}
