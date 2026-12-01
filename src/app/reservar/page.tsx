import type { Metadata } from "next";
import FormularioReserva from "@/components/reserva/FormularioReserva";
import { listarServicios } from "@/server/repos/servicios";
import { listarBarberos } from "@/server/repos/barberos";

export const metadata: Metadata = {
  title: "Reservar cita — LEGENDS BARBERSHOP",
  description: "Elige servicio, barbero y hora. Recibe tu código de reserva al instante.",
  alternates: { canonical: "/reservar" },
};

export default async function Reservar({
  searchParams,
}: {
  searchParams: Promise<{ barbero?: string }>;
}) {
  const { barbero } = await searchParams;
  const barberoPreseleccionado = barbero ? Number(barbero) : null;
  const servicios = listarServicios();
  const barberos = listarBarberos();

  return (
    <FormularioReserva
      servicios={servicios}
      barberos={barberos}
      barberoPreseleccionado={
        barberoPreseleccionado && barberos.some((b) => b.id === barberoPreseleccionado)
          ? barberoPreseleccionado
          : null
      }
    />
  );
}
