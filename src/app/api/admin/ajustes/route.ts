import { NextResponse } from "next/server";
import { esquemaAjustesAdmin } from "@/lib/esquemas";
import { guardarAjustesReserva, guardarHorarioGlobal } from "@/server/config";
import { obtenerAjustesReserva, obtenerHorarioGlobal } from "@/server/config";
import { cuerpoJson, exigirAdmin } from "@/server/proteccion-admin";

export async function GET(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  return NextResponse.json({ ok: true, ajustes: obtenerAjustesReserva(), horario: obtenerHorarioGlobal() });
}

export async function PUT(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;
  const parseado = esquemaAjustesAdmin.safeParse(await cuerpoJson(request));
  if (!parseado.success) {
    return NextResponse.json({ ok: false, error: parseado.error.issues[0]?.message || "Datos no válidos." }, { status: 400 });
  }
  for (const [dia, tramo] of Object.entries(parseado.data.horario)) {
    if (Number(dia) < 0 || Number(dia) > 6) {
      return NextResponse.json({ ok: false, error: "Día de la semana no válido." }, { status: 400 });
    }
    if (tramo.activo && tramo.desde >= tramo.hasta) {
      return NextResponse.json({ ok: false, error: `El día ${dia}: la hora de cierre debe ser posterior a la de apertura.` }, { status: 400 });
    }
  }
  guardarAjustesReserva(parseado.data);
  guardarHorarioGlobal(parseado.data.horario);
  return NextResponse.json({ ok: true });
}
