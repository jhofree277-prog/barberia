"use client";

/** Pagos registrados: importe, método y borrado (los ingresos salen SOLO de aquí). */
import { useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import type { PagoListado, ResumenIngresos } from "@/server/repos/pagos";
import { soles } from "@/lib/formato";

export default function TablaPagos({
  pagos,
  resumen,
}: {
  pagos: PagoListado[];
  resumen: ResumenIngresos;
}) {
  const [items, setItems] = useState(pagos);
  const [error, setError] = useState<string | null>(null);

  const borrar = async (id: number) => {
    const r = await fetch(`/api/admin/pagos/${id}`, { method: "DELETE" });
    if (!r.ok) {
      setError("No se pudo eliminar el pago.");
      return;
    }
    setItems((xs) => xs.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">Últimos 90 días</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Ingresos</h1>
        </div>
        <a
          href={`/api/admin/export/citas?desde=${new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)}T00:00&hasta=${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T00:00`}
          className="border border-hueso/20 px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-hueso transition-colors hover:border-ascua"
        >
          Exportar CSV
        </a>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Ingresos cobrados</p>
          <p className="display mt-2 text-4xl text-hueso">{soles(resumen.ingresosCents)}</p>
        </div>
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Por cobrar</p>
          <p className="display mt-2 text-4xl text-ascua">{soles(resumen.porCobrarCents)}</p>
        </div>
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Por método</p>
          {resumen.porMetodo.length === 0 ? (
            <p className="mt-3 text-sm text-cemento-2">Sin pagos.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm">
              {resumen.porMetodo.map((m) => (
                <li key={m.metodo} className="flex justify-between text-cemento">
                  <span className="capitalize">{m.metodo}</span>
                  <span className="text-hueso">{soles(m.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="border-l-2 border-ascua bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {error}
        </p>
      )}

      <div className="border borde-fino bg-carbon-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b borde-fino text-left">
                <th className="px-5 py-3 font-medium text-cemento">Fecha</th>
                <th className="px-5 py-3 font-medium text-cemento">Cliente</th>
                <th className="px-5 py-3 font-medium text-cemento">Cita</th>
                <th className="px-5 py-3 font-medium text-cemento">Método</th>
                <th className="px-5 py-3 text-right font-medium text-cemento">Importe</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-cemento-2/20">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 text-cemento-2">{p.fecha_iso.replace("T", " ")}</td>
                  <td className="px-5 py-3.5 font-medium text-hueso">{p.cliente_nombre}</td>
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/reserva/${p.codigo}`}
                      target="_blank"
                      className="text-cemento transition-colors hover:text-hueso"
                    >
                      {p.codigo}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 capitalize text-cemento">{p.metodo}</td>
                  <td className="px-5 py-3.5 text-right font-medium text-hueso">
                    {soles(p.importe_cents)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => borrar(p.id)}
                      aria-label="Eliminar pago"
                      className="p-2 text-cemento-2 transition-colors hover:text-ascua"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-cemento-2">
                    No hay pagos registrados en el periodo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-cemento-2">
        Los ingresos se calculan exclusivamente desde los pagos registrados, nunca desde el precio
        de las citas.
      </p>
    </div>
  );
}
