import type { Metadata } from "next";
import FormularioAcceso from "@/components/admin/FormularioAcceso";
import { adminActual } from "@/server/proteccion-admin";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Acceso del negocio — LEGENDS BARBERSHOP",
  robots: { index: false, follow: false },
};

export default async function Acceso() {
  const usuario = await adminActual();
  if (usuario) redirect("/admin");
  return <FormularioAcceso />;
}
