"use client";

/** Editor de horario semanal reutilizado (horario global y horario de barbero). */
import { Plus, Trash2 } from "lucide-react";
import type { HorarioSemanal, TramoHorario } from "@/server/tipos";

const DIAS: { id: string; label: string; corto: string }[] = [
  { id: "1", label: "Lunes", corto: "L" },
  { id: "2", label: "Martes", corto: "M" },
  { id: "3", label: "Miércoles", corto: "X" },
  { id: "4", label: "Jueves", corto: "J" },
  { id: "5", label: "Viernes", corto: "V" },
  { id: "6", label: "Sábado", corto: "S" },
  { id: "0", label: "Domingo", corto: "D" },
];

function tramoVacio(): TramoHorario {
  return { activo: false, desde: "10:00", hasta: "15:00", descansos: [] };
}

export default function EditorHorario({
  horario,
  onChange,
  titulo,
}: {
  horario: HorarioSemanal;
  onChange: (horario: HorarioSemanal) => void;
  titulo?: string;
}) {
  const actualizar = (dia: string, cambios: Partial<TramoHorario>) => {
    const actual: TramoHorario = horario[dia] ?? tramoVacio();
    onChange({ ...horario, [dia]: { ...actual, ...cambios } });
  };

  const actualizarDescanso = (
    dia: string,
    indice: number,
    cambios: Partial<{ desde: string; hasta: string }>,
  ) => {
    const actual: TramoHorario = horario[dia] ?? tramoVacio();
    const descansos = actual.descansos.map((d, i) => (i === indice ? { ...d, ...cambios } : d));
    actualizar(dia, { descansos });
  };

  return (
    <div className="border borde-fino bg-carbon-2">
      {titulo && <h3 className="etiqueta border-b borde-fino px-6 py-4">{titulo}</h3>}
      <div className="divide-y divide-cemento-2/20">
        {DIAS.map((dia) => {
          const t: TramoHorario = horario[dia.id] ?? tramoVacio();
          return (
            <div key={dia.id} className="grid gap-3 px-6 py-4 md:grid-cols-[6.5rem_1fr]">
              <label className="flex cursor-pointer items-center gap-2.5 pt-1">
                <input
                  type="checkbox"
                  checked={t.activo}
                  onChange={(e) => actualizar(dia.id, { activo: e.target.checked })}
                  className="h-4 w-4 accent-oro"
                />
                <span className={`text-sm font-semibold ${t.activo ? "text-hueso" : "text-cemento-2"}`}>
                  {dia.label}
                </span>
              </label>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="time"
                    value={t.desde}
                    disabled={!t.activo}
                    aria-label={`Apertura ${dia.label}`}
                    onChange={(e) => actualizar(dia.id, { desde: e.target.value })}
                    className="border borde-fino bg-carbon px-2.5 py-1.5 text-sm text-hueso disabled:opacity-40 [color-scheme:dark]"
                  />
                  <span className="text-cemento-2">—</span>
                  <input
                    type="time"
                    value={t.hasta}
                    disabled={!t.activo}
                    aria-label={`Cierre ${dia.label}`}
                    onChange={(e) => actualizar(dia.id, { hasta: e.target.value })}
                    className="border borde-fino bg-carbon px-2.5 py-1.5 text-sm text-hueso disabled:opacity-40 [color-scheme:dark]"
                  />
                  <button
                    type="button"
                    disabled={!t.activo}
                    onClick={() =>
                      actualizar(dia.id, { descansos: [...t.descansos, { desde: "14:00", hasta: "15:00" }] })
                    }
                    className="ml-auto flex items-center gap-1.5 border border-hueso/20 px-2.5 py-1.5 text-[0.68rem] uppercase tracking-[0.16em] text-cemento transition-colors hover:border-ascua hover:text-hueso disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Descanso
                  </button>
                </div>
                {t.descansos.map((d, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-xs text-cemento-2">Descanso</span>
                    <input
                      type="time"
                      value={d.desde}
                      disabled={!t.activo}
                      aria-label={`Inicio descanso ${dia.label}`}
                      onChange={(e) => actualizarDescanso(dia.id, i, { desde: e.target.value })}
                      className="border borde-fino bg-carbon px-2 py-1.5 text-sm text-hueso disabled:opacity-40 [color-scheme:dark]"
                    />
                    <span className="text-cemento-2">—</span>
                    <input
                      type="time"
                      value={d.hasta}
                      disabled={!t.activo}
                      aria-label={`Fin descanso ${dia.label}`}
                      onChange={(e) => actualizarDescanso(dia.id, i, { hasta: e.target.value })}
                      className="border borde-fino bg-carbon px-2 py-1.5 text-sm text-hueso disabled:opacity-40 [color-scheme:dark]"
                    />
                    <button
                      type="button"
                      aria-label="Quitar descanso"
                      onClick={() =>
                        actualizar(dia.id, { descansos: t.descansos.filter((_, idx) => idx !== i) })
                      }
                      className="p-1.5 text-cemento-2 transition-colors hover:text-ascua"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {!t.activo && <p className="text-xs text-cemento-2">Cerrado</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
