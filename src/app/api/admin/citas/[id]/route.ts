import { NextResponse } from "next/server";
import { esquemaMoverCita } from "@/lib/esquemas";
import { cambiarEstadoCita, moverCita, obtenerCita } from "@/server/repos/citas";
import { obtenerServicio } from "@/server/repos/servicios";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function PATCH(request: Request, contexto: { params: Promise<{ id: string }> }) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  const { id } = await contexto.params;
  const citaId = Number(id);
  if (!Number.isInteger(citaId)) {
    return NextResponse.json({ ok: false, error: "Identificador no válido." }, { status: 400 });
  }
  const cita = obtenerCita(citaId);
  if (!cita) return NextResponse.json({ ok: false, error: "Cita no encontrada." }, { status: 404 });

  const parseado = esquemaMoverCita.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json(
      { ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." },
      { status: 400 },
    );
  }
  const d = parseado.data;

  if (d.estado) {
    const r = cambiarEstadoCita(citaId, d.estado);
    if (!r.ok) return NextResponse.json(r, { status: 422 });
  }

  if (d.barberoId || d.inicioISO || d.servicioId) {
    let duracionMin = cita.duracion_min;
    if (d.servicioId) {
      const servicio = obtenerServicio(d.servicioId);
      if (!servicio || !servicio.activo) {
        return NextResponse.json({ ok: false, error: "Servicio no disponible." }, { status: 422 });
      }
      duracionMin = servicio.duracion_min;
    }
    const r = moverCita(citaId, {
      barberoId: d.barberoId ?? cita.barbero_id,
      inicioISO: d.inicioISO ?? cita.inicio_iso,
      duracionMin,
      servicioId: d.servicioId,
      notas: d.notas ?? undefined,
    });
    if (!r.ok) return NextResponse.json(r, { status: 409 });
  } else if (d.notas !== undefined) {
    const { db } = await import("@/server/db");
    db().prepare(`UPDATE citas SET notas = ? WHERE id = ?`).run(d.notas, citaId);
  }

  return NextResponse.json({ ok: true });
}
