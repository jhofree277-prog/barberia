import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { obtenerCliente } from "@/server/repos/clientes";
import { listarCitasDeCliente } from "@/server/repos/citas";
import { soles, precio, fechaLarga } from "@/lib/formato";

export const metadata: Metadata = { title: "Ficha de cliente — Panel LEGENDS BARBERSHOP" };

const ESTADOS: Record<string, string> = {
  pendiente_cliente: "Pendiente de confirmación del cliente",
  pendiente_admin: "Pendiente de aprobación",
  confirmada: "Confirmada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
  atendida: "Atendida",
  no_show: "Cliente ausente",
  expirada: "Expirada",
};

export default async function FichaCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cliente = obtenerCliente(Number(id));
  if (!cliente) notFound();

  const citas = listarCitasDeCliente(cliente.id);

  return (
    <div className="space-y-6">
      <header>
        <Link
          href="/admin/clientes"
          className="etiqueta transition-colors hover:text-hueso"
        >
          ← Clientes
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="etiqueta">Ficha</p>
            <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">{cliente.nombre}</h1>
          </div>
          <dl className="text-sm">
            <dt className="etiqueta">Teléfono</dt>
            <dd className="text-hueso">
              <a href={`tel:${cliente.telefono}`} className="underline-offset-4 hover:underline">
                {cliente.telefono}
              </a>
            </dd>
          </dl>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Contacto</p>
          <p className="mt-3 text-sm text-hueso">{cliente.email || "Sin email registrado"}</p>
          <p className="mt-4 text-xs text-cemento-2">
            Cliente desde {cliente.creado_iso.replace("T", " ")}
          </p>
        </div>
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Notas internas</p>
          <p className="mt-3 text-sm leading-relaxed text-hueso">
            {cliente.notas || "Sin notas."}
          </p>
          <p className="mt-4 text-xs text-cemento-2">Solo las ve el equipo desde el panel.</p>
        </div>
      </div>

      <section className="border borde-fino bg-carbon-2">
        <h2 className="etiqueta border-b borde-fino px-6 py-4">
          Historial de citas ({citas.length})
        </h2>
        {citas.length === 0 ? (
          <p className="px-6 py-8 text-sm text-cemento-2">Todavía no tiene citas.</p>
        ) : (
          <ul className="divide-y divide-cemento-2/20">
            {citas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                <div>
                  <p className="text-hueso">
                    {fechaLarga(c.inicio_iso)} · {c.inicio_iso.split("T")[1]}–{c.fin_iso.split("T")[1]}
                  </p>
                  <p className="text-cemento-2">
                    {c.servicio_nombre} · {c.barbero_nombre} · {precio(c.precio_cents)}
                    {c.pagado_cents > 0 ? ` · cobrado ${soles(c.pagado_cents)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`badge-estado estado-${c.estado}`}>
                    {ESTADOS[c.estado] ?? c.estado}
                  </span>
                  <Link
                    href={`/reserva/${c.codigo}`}
                    target="_blank"
                    className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-cemento transition-colors hover:text-hueso"
                  >
                    {c.codigo} →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
