"use client";

/** Altas y ediciones de barbero, con horario semanal propio u horario global. */
import { useState } from "react";
import { Pencil, Plus, X, User } from "lucide-react";
import type { Barbero, HorarioSemanal } from "@/server/tipos";
import EditorHorario from "./EditorHorario";

type Form = {
  nombre: string;
  especialidad: string;
  descripcion: string;
  foto: string | null;
  usarHorarioGlobal: boolean;
  horario: HorarioSemanal;
  activo: boolean;
  orden: number;
};

function desdeBarbero(b: Barbero, horarioGlobal: HorarioSemanal): Form {
  const propio = b.horario_json ? (JSON.parse(b.horario_json) as HorarioSemanal) : null;
  return {
    nombre: b.nombre,
    especialidad: b.especialidad,
    descripcion: b.descripcion,
    foto: b.foto,
    usarHorarioGlobal: !propio,
    horario: propio ?? horarioGlobal,
    activo: !!b.activo,
    orden: b.orden,
  };
}

const VACIO = (horarioGlobal: HorarioSemanal): Form => ({
  nombre: "",
  especialidad: "",
  descripcion: "",
  foto: null,
  usarHorarioGlobal: true,
  horario: horarioGlobal,
  activo: true,
  orden: 0,
});

export default function TablaBarberos({
  inicial,
  horarioGlobal,
}: {
  inicial: Barbero[];
  horarioGlobal: HorarioSemanal;
}) {
  const [barberos, setBarberos] = useState(inicial);
  const [editando, setEditando] = useState<{ id: number | null; form: Form } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subirFoto = async (archivo: File) => {
    const datos = new FormData();
    datos.set("archivo", archivo);
    const r = await fetch("/api/admin/uploads", { method: "POST", body: datos });
    const j = await r.json();
    if (!r.ok || !j.ok) {
      setError(j.error || "No se pudo subir la imagen.");
      return;
    }
    setEditando((actual) =>
      actual ? { ...actual, form: { ...actual.form, foto: j.url } } : actual,
    );
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setError(null);
    const { form } = editando;
    const cuerpo = {
      nombre: form.nombre,
      especialidad: form.especialidad,
      descripcion: form.descripcion,
      foto: form.foto,
      horario_json: form.usarHorarioGlobal ? null : JSON.stringify(form.horario),
      activo: form.activo,
      orden: form.orden,
    };
    const url = editando.id ? `/api/admin/barberos/${editando.id}` : "/api/admin/barberos";
    const r = await fetch(url, {
      method: editando.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) {
      setError(j.error || "No se pudo guardar el barbero.");
      return;
    }
    const lista = await fetch("/api/admin/barberos").then((x) => x.json());
    setBarberos(lista.barberos);
    setEditando(null);
    setAviso(editando.id ? "Barbero actualizado." : "Barbero creado.");
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">LEGENDS · equipo (perfiles de ejemplo hasta su confirmación)</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Barberos</h1>
        </div>
        <button
          type="button"
          onClick={() => setEditando({ id: null, form: VACIO(horarioGlobal) })}
          className="flex items-center gap-2 bg-ascua px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon transition-colors hover:bg-ascua-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Nuevo barbero
        </button>
      </header>

      {aviso && (
        <p role="status" className="border-l-2 border-hueso bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {aviso}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {barberos.map((b) => (
          <article key={b.id} className="flex gap-4 border borde-fino bg-carbon-2 p-5">
            <div className="h-20 w-20 shrink-0 overflow-hidden border borde-fino bg-carbon-3">
              {b.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.foto} alt={b.nombre} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-cemento-2">
                  <User className="h-6 w-6" aria-hidden="true" />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="display text-2xl text-hueso">{b.nombre}</h2>
                  <p className="etiqueta mt-1">{b.especialidad || "Sin especialidad"}</p>
                </div>
                <span className={`badge-estado ${b.activo ? "border-hueso/50 text-hueso" : "border-cemento-2 text-cemento-2"}`}>
                  {b.activo ? "activo" : "oculto"}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-cemento-2">{b.descripcion || "—"}</p>
              <p className="mt-2 text-xs text-cemento-2">
                {b.horario_json ? "Horario propio" : "Sigue el horario global"}
              </p>
              <button
                type="button"
                onClick={() => setEditando({ id: b.id, form: desdeBarbero(b, horarioGlobal) })}
                className="mt-3 flex items-center gap-2 border border-hueso/20 px-3 py-1.5 text-[0.7rem] uppercase tracking-[0.16em] text-cemento transition-colors hover:border-ascua hover:text-hueso"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Editar
              </button>
            </div>
          </article>
        ))}
      </div>

      {editando && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-carbon/85 p-4"
          onClick={() => setEditando(null)}
          role="dialog"
          aria-modal="true"
          aria-label={editando.id ? "Editar barbero" : "Nuevo barbero"}
        >
          <form
            onSubmit={guardar}
            onClick={(e) => e.stopPropagation()}
            className="my-8 w-full max-w-2xl border borde-fino bg-carbon-2 p-6"
          >
            <div className="flex items-start justify-between">
              <h2 className="display text-2xl text-hueso">
                {editando.id ? "Editar barbero" : "Nuevo barbero"}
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
              <div>
                <label htmlFor="b-nombre" className="etiqueta mb-1 block">
                  Nombre
                </label>
                <input
                  id="b-nombre"
                  required
                  value={editando.form.nombre}
                  onChange={(e) => setEditando({ ...editando, form: { ...editando.form, nombre: e.target.value } })}
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="b-esp" className="etiqueta mb-1 block">
                  Especialidad
                </label>
                <input
                  id="b-esp"
                  value={editando.form.especialidad}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, especialidad: e.target.value } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="b-desc" className="etiqueta mb-1 block">
                  Descripción corta
                </label>
                <textarea
                  id="b-desc"
                  rows={2}
                  value={editando.form.descripcion}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, descripcion: e.target.value } })
                  }
                  className="w-full resize-none border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="b-foto-archivo" className="etiqueta mb-1 block">
                  Subir fotografía (JPG, PNG, WebP o SVG, máx. 5 MB)
                </label>
                <input
                  id="b-foto-archivo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  onChange={(e) => {
                    const archivo = e.target.files?.[0];
                    if (archivo) subirFoto(archivo);
                  }}
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
                <label htmlFor="b-foto" className="etiqueta mb-1 mt-3 block">
                  O pegar ruta / URL de imagen
                </label>
                <input
                  id="b-foto"
                  value={editando.form.foto ?? ""}
                  placeholder="/media/legends/avatars/barber-1.svg"
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, foto: e.target.value || null } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
                {editando.form.foto ? (
                  <p className="mt-2 text-xs text-cemento-2">Imagen actual: {editando.form.foto}</p>
                ) : null}
              </div>
              <div>
                <label htmlFor="b-orden" className="etiqueta mb-1 block">
                  Orden
                </label>
                <input
                  id="b-orden"
                  type="number"
                  min={0}
                  value={editando.form.orden}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, orden: Number(e.target.value) } })
                  }
                  className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
                />
              </div>
              <label className="flex items-center gap-2 pt-6 text-sm text-hueso">
                <input
                  type="checkbox"
                  checked={editando.form.activo}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, activo: e.target.checked } })
                  }
                  className="h-4 w-4 accent-oro"
                />
                Acepta reservas
              </label>
            </div>

            <div className="mt-6">
              <label className="flex items-center gap-2 text-sm text-hueso">
                <input
                  type="checkbox"
                  checked={editando.form.usarHorarioGlobal}
                  onChange={(e) =>
                    setEditando({ ...editando, form: { ...editando.form, usarHorarioGlobal: e.target.checked } })
                  }
                  className="h-4 w-4 accent-oro"
                />
                Usar el horario global del negocio
              </label>
              {!editando.form.usarHorarioGlobal && (
                <div className="mt-4">
                  <EditorHorario
                    horario={editando.form.horario}
                    onChange={(h) => setEditando({ ...editando, form: { ...editando.form, horario: h } })}
                    titulo="Horario propio"
                  />
                </div>
              )}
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
