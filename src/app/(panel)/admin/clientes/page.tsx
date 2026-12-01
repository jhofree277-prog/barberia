import type { Metadata } from "next";
import ListaClientes from "@/components/admin/ListaClientes";
import { listarClientes } from "@/server/repos/clientes";

export const metadata: Metadata = { title: "Clientes — Panel LEGENDS BARBERSHOP" };

export default async function Clientes({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const clientes = listarClientes(q);
  return <ListaClientes inicial={clientes} qInicial={q ?? ""} />;
}
