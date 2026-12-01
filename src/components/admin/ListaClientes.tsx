"use client";

/** Listado y búsqueda de clientes (búsqueda por querystring con debounce). */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, User } from "lucide-react";

type ClienteFila = {
  id: number;
  nombre: string;
  telefono: string;
  email: string | null;
  citas: number;
  ultimo_iso: string | null;
};

export default function ListaClientes({ inicial, qInicial }: { inicial: ClienteFila[]; qInicial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(qInicial);

  useEffect(() => {
    const t = setTimeout(() => {
      if (q === qInicial) return;
      router.replace(q ? `/admin/clientes?q=${encodeURIComponent(q)}` : "/admin/clientes", { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, qInicial, router]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">Fichas</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Clientes</h1>
        </div>
        <div className="flex items-center gap-2 border border-hueso/20 px-3 py-2.5">
          <Search className="h-4 w-4 text-cemento-2" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, teléfono o email…"
            aria-label="Buscar clientes"
            className="w-64 bg-transparent text-sm text-hueso outline-none placeholder:text-cemento-2"
          />
        </div>
      </header>

      <div className="border borde-fino bg-carbon-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b borde-fino text-left">
                <th className="px-5 py-3 font-medium text-cemento">Cliente</th>
                <th className="px-5 py-3 font-medium text-cemento">Teléfono</th>
                <th className="px-5 py-3 font-medium text-cemento">Email</th>
                <th className="px-5 py-3 font-medium text-cemento">Citas</th>
                <th className="px-5 py-3 font-medium text-cemento">Última cita</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-cemento-2/20">
              {inicial.map((c) => (
                <tr key={c.id} className="transition-colors hover:bg-carbon-3/60">
                  <td className="px-5 py-3.5">
                    <span className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center border borde-fino text-cemento-2">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="font-medium text-hueso">{c.nombre}</span>
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-cemento">{c.telefono}</td>
                  <td className="px-5 py-3.5 text-cemento-2">{c.email || "—"}</td>
                  <td className="px-5 py-3.5 text-cemento">{c.citas}</td>
                  <td className="px-5 py-3.5 text-cemento-2">
                    {c.ultimo_iso ? c.ultimo_iso.replace("T", " ") : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/admin/clientes/${c.id}`}
                      className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-cemento transition-colors hover:text-hueso"
                    >
                      Ver ficha →
                    </Link>
                  </td>
                </tr>
              ))}
              {inicial.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-cemento-2">
                    {q ? "Ningún cliente coincide con la búsqueda." : "Todavía no hay clientes registrados."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
