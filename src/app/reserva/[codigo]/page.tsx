import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obtenerCitaPorCodigo } from "@/server/repos/citas";
import { precio, fechaLarga } from "@/lib/formato";
import { negocio } from "@/config/negocio";

export const metadata: Metadata = {
  title: "Tu reserva — LEGENDS BARBERSHOP",
  robots: { index: false, follow: false },
};

const ESTADO_TEXTO: Record<string, { titulo: string; clase: string }> = {
  pendiente_cliente: { titulo: "Pendiente de confirmación del cliente", clase: "estado-pendiente_cliente" },
  pendiente_admin: { titulo: "Pendiente de aprobación", clase: "estado-pendiente_admin" },
  confirmada: { titulo: "Confirmada", clase: "estado-confirmada" },
  rechazada: { titulo: "Rechazada", clase: "estado-rechazada" },
  cancelada: { titulo: "Cancelada", clase: "estado-cancelada" },
  atendida: { titulo: "Atendida", clase: "estado-atendida" },
  no_show: { titulo: "Cliente ausente", clase: "estado-no_show" },
  expirada: { titulo: "Expirada", clase: "estado-expirada" },
};

const PENDIENTES = ["pendiente_cliente", "pendiente_admin"];

export default async function ConsultaReserva({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const cita = obtenerCitaPorCodigo(codigo.toUpperCase());
  if (!cita) notFound();

  const estado = ESTADO_TEXTO[cita.estado] ?? ESTADO_TEXTO.pendiente_cliente;

  return (
    <main id="contenido" className="mx-auto max-w-3xl px-5 py-20 md:px-10">
      <Link href="/" className="etiqueta text-cemento hover:text-hueso">
        ← Volver a la web
      </Link>
      <p className="etiqueta mt-8 flex items-center gap-3">
        <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
        Reserva {cita.codigo}
      </p>
      <h1 className="display mt-4 text-[clamp(2.6rem,7vw,4.2rem)] text-hueso">
        {cita.cliente_nombre.split(" ")[0]}, tu cita
      </h1>
      <span className={`mt-6 inline-block border-2 px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em] ${estado.clase}`}>
        {estado.titulo}
      </span>

      <dl className="mt-10 grid grid-cols-1 gap-5 border-t borde-fino pt-8 sm:grid-cols-2">
        <div>
          <dt className="etiqueta">Cuándo</dt>
          <dd className="mt-1 text-hueso">
            {fechaLarga(cita.inicio_iso)} · {cita.inicio_iso.split("T")[1]}–{cita.fin_iso.split("T")[1]}
          </dd>
        </div>
        <div>
          <dt className="etiqueta">Con quién</dt>
          <dd className="mt-1 text-hueso">{cita.barbero_nombre}</dd>
        </div>
        <div>
          <dt className="etiqueta">Servicio</dt>
          <dd className="mt-1 text-hueso">
            {cita.servicio_nombre} · {cita.duracion_min} min
          </dd>
        </div>
        <div>
          <dt className="etiqueta">Precio (de ejemplo)</dt>
          <dd className="mt-1 text-hueso">{precio(cita.precio_cents)}</dd>
        </div>
      </dl>

      {PENDIENTES.includes(cita.estado) ? (
        <p className="mt-10 border-l-2 border-oro bg-carbon-2 p-5 text-sm leading-relaxed text-hueso/90">
          Esta solicitud está{" "}
          <strong>
            {cita.estado === "pendiente_cliente"
              ? "pendiente de tu confirmación (tienes 15 minutos desde el enlace de WhatsApp)"
              : "pendiente de aprobación del negocio"}
          </strong>
          . Si tienes dudas, escribe a {negocio.nombre} al WhatsApp{" "}
          <a
            href={`https://wa.me/${(negocio.contacto.whatsapp || "51958357436").replace(/[^\d]/g, "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-oro underline-offset-4 hover:underline"
          >
            {negocio.contacto.telefono || "+51 958 357 436"}
          </a>{" "}
          mencionando tu código.
        </p>
      ) : null}

      <p className="mt-6 text-xs text-cemento-2">
        {negocio.ubicacion.direccion || "Calle Bolívar #235"}, {negocio.ubicacion.ciudad || "Ica"} ·{" "}
        {negocio.ubicacion.nota || "Frente a la Catedral de la Plaza de Armas"}
      </p>
    </main>
  );
}
