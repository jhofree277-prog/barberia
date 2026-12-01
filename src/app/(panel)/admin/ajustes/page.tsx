import type { Metadata } from "next";
import FormularioAjustes from "@/components/admin/FormularioAjustes";
import { adminActual } from "@/server/proteccion-admin";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Ajustes — Panel LEGENDS BARBERSHOP" };

export default async function Ajustes() {
  const usuario = await adminActual();
  if (!usuario) redirect("/admin/acceso");
  return <FormularioAjustes usuario={usuario.usuario} />;
}
