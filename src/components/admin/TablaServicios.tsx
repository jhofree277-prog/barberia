"use client";

/** Alta y edición de servicios. El precio siempre se guarda en céntimos. */
import { useState } from "react";
import { Pencil, Plus, X } from "lucide-react";
import type { Servicio } from "@/server/tipos";
import { precio } from "@/lib/formato";

type Form = {
  nombre: string;
  descripcion: string;
  duracion_min: number;
  precio_soles: number;
  categoria: string;
  activo: boolean;
  orden: number;
};

const VACIO: Form = {
  nombre: "",
  descripcion: "",
  duracion_min: 45,
  precio_soles: 35,
  categoria: "Cortes",
  activo: true,
  orden: 0,
};

export default function TablaServicios({ inicial }: { inicial: Servicio[] }) {
  const [servicios, setServicios] = useState(inicial);
  const [editando, setEditando] = useState<{ id: number | null; form: Form } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setError(null);
    const cuerpo = {
      nombre: editando.form.nombre,
      descripcion: editando.form.descripcion,
      duracion_min: editando.form.duracion_min,
      precio_cents: Math.round(editando.form.precio_soles * 100),
      categoria: editando.form.categoria,
      activo: editando.form.activo,
      orden: editando.form.orden,
    };
    const url = editando.id ? `/api/admin/servicios/${editando.id}` : "/api/admin/servicios";
    const r = await fetch(url, {
      method: editando.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) {
      setError(j.error || "No se pudo guardar el servicio.");
      return;
    }
    const lista = await fetch("/api/admin/servicios").then((x) => x.json());
    setServicios(lista.servicios);
    setEditando(null);
    setAviso(editando.id ? "Servicio actualizado." : "Servicio creado.");
  };

  const alternar = async (s: Servicio) => {
    const r = await fetch(`/api/admin/servicios/${s.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        nombre: s.nombre,
        descripcion: s.descripcion,
        duracion_min: s.duracion_min,
        precio_cents: s.precio_cents,
        categoria: s.categoria,
        activo: !s.activo,
        orden: s.orden,
      }),
    });
    if (r.ok) {
      setServicios((xs) => xs.map((x) => (x.id === s.id ? { ...x, activo: s.activo ? 0 : 1 } : x)));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">LEGENDS · carta de servicios (precios registrados en el sistema)</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Servicios</h1>
        </div>
        <button
          type="button"
          onClick={() => setEditando({ id: null, form: { ...VACIO, orden: servicios.length + 1 } })}
          className="flex items-center gap-2 bg-ascua px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon transition-colors hover:bg-ascua-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo servicio
        </button>
      </header>

      {aviso && (
        <p role="status" className="border-l-2 border-hueso bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {aviso}
        </p>
      )}

      <div className="border borde-fino bg-carbon-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b borde-fino text-left">
                <th className="px-5 py-3 font-medium text-cemento">Servicio</th>
                <th className="px-5 py-3 font-medium text-cemento">Categoría</th>
                <th className="px-5 py-3 font-medium text-cemento">Duración</th>
                <th className="px-5 py-3 font-medium text-cemento">Precio</th>
                <th className="px-5 py-3 font-medium text-cemento">Estado</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-cemento-2/20">
              {servicios.map((s) => (
                <tr key={s.id} className={s.activo ? "" : "opacity-55"}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-hueso">{s.nombre}</p>
                    <p className="line-clamp-1 text-xs text-cemento-2">{s.descripcion}</p>
                  </td>
                  <td className="px-5 py-3.5 text-cemento">{s.categoria}</td>
                  <td className="px-5 py-3.5 text-cemento">{s.duracion_min} min</td>
                  <td className="px-5 py-3.5 font-medium text-hueso">{precio(s.precio_cents)}</td>
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => alternar(s)}
                      className={`badge-estado ${s.activo ? "border-hueso/50 text-hueso" : "border-cemento-2 text-cemento-2"}`}
                    >
                      {s.activo ? "activo" : "oculto"}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setEditando({
                          id: s.id,
                          form: {
                            nombre: s.nombre,
                            descripcion: s.descripcion,
                            duracion_min: s.duracion_min,
                            precio_soles: s.precio_cents / 100,
                            categoria: s.categoria,
                            activo: !!s.activo,
                            orden: s.orden,
                          },
                        })
                      }
                      aria-label={`Editar ${s.nombre}`}
                      className="p-2 text-cemento transition-colors hover:text-hueso"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editando && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/85 p-4"
          onClick={() => setEditando(null)}
          role="dialog"
          aria-modal="true"
          aria-label={editando.id ? "Editar servicio" : "Nuevo servicio"}
        >
          <form
            onSubmit={guardar}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto border borde-fino bg-carbon-2 p-6"
          >
            <div className="flex items-start justify-between">
              <h2 className="display text-2xl text-hueso">
                {editando.id ? "Editar servicio" : "Nuevo servicio"}
              </h2>
              <button
                type="button"
                onClick={() => setEditando(null)}
                aria-label="Cerrar"
                className="p-2 text-cemento hover:text-hueso"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="s-nombre" className="etiqueta mb-1 block">
                  Nombre
                </label>
                <input
                  id="s-nombre"
                  required
                  value={editando.form.nombre}
                  onChange={(e) => setEditando({ ...editando, form: { ...editando.form, nombre: e.target.value } })}
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="s-desc" className="etiqueta mb-1 block">
                  Descripción
                </label>
                <textarea
                  id="s-desc"
                  rows={2}
                  value={editando.form.descripcion}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, descripcion: e.target.value } })
                  }
                  className="w-full resize-none border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="s-dur" className="etiqueta mb-1 block">
                  Duración (min)
                </label>
                <input
                  id="s-dur"
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={editando.form.duracion_min}
                  onChange={(e) =>
                    setEditando({
                      ...editando,
                      form: { ...editando.form, duracion_min: Number(e.target.value) },
                    })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="s-precio" className="etiqueta mb-1 block">
                  Precio (S/) · dato de la carta
                </label>
                <input
                  id="s-precio"
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={editando.form.precio_soles}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, precio_soles: Number(e.target.value) } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="s-cat" className="etiqueta mb-1 block">
                  Categoría
                </label>
                <input
                  id="s-cat"
                  required
                  value={editando.form.categoria}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, categoria: e.target.value } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="s-orden" className="etiqueta mb-1 block">
                  Orden
                </label>
                <input
                  id="s-orden"
                  type="number"
                  min={0}
                  value={editando.form.orden}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, orden: Number(e.target.value) } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-hueso sm:col-span-2">
                <input
                  type="checkbox"
                  checked={editando.form.activo}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, activo: e.target.checked } })
                  }
                  className="h-4 w-4 accent-oro"
                />
                Visible para reservar
              </label>
            </div>

            {error && (
              <p role="alert" className="mt-4 border-l-2 border-ascua bg-carbon px-4 py-3 text-sm text-hueso">
                {error}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button
                type="submit"
                className="bg-ascua px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon transition-colors hover:bg-ascua-2"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setEditando(null)}
                className="border border-hueso/20 px-5 py-2.5 text-[0.72rem] uppercase tracking-[0.16em] text-cemento transition-colors hover:text-hueso"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
