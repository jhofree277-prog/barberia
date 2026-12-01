import { NextResponse } from "next/server";
import { esquemaReserva } from "@/lib/esquemas";
import { crearCita, expirarSolicitudes } from "@/server/repos/citas";
import { getBusinessConfig } from "@/server/config";
import { prepareBookingNotifications } from "@/server/whatsapp";
import { limitar } from "@/server/limites";
import { ipDe } from "@/server/auth";

export async function POST(request: Request) {
  if (!limitar(ipDe(request))) {
    return NextResponse.json(
      { ok: false, error: "Demasiadas solicitudes. Espera unos minutos y vuelve a intentarlo." },
      { status: 429 },
    );
  }
  expirarSolicitudes();

  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Petición no válida." }, { status: 400 });
  }

  const parseado = esquemaReserva.safeParse(cuerpo);
  if (!parseado.success) {
    const primero = parseado.error.issues[0];
    return NextResponse.json(
      { ok: false, error: primero?.message || "Revisa los datos del formulario.", campo: primero?.path[0] },
      { status: 400 },
    );
  }
  const datos = parseado.data;
  if (datos.trampa) {
    return NextResponse.json({ ok: false, error: "No se pudo completar la reserva." }, { status: 400 });
  }

  const resultado = crearCita({
    servicioId: datos.servicioId,
    barberoId: datos.barberoId,
    fecha: datos.fecha,
    hora: datos.hora,
    nombre: datos.nombre,
    telefono: datos.telefono,
    email: datos.email || null,
    notas: datos.notas || null,
    consentimiento: datos.consentimiento,
  });

  if (!resultado.ok) {
    return NextResponse.json(resultado, {
      status: resultado.conflicto ? 409 : 422,
    });
  }

  const config = getBusinessConfig();
  const base = process.env.SITE_URL || "http://localhost:3000";
  const manageUrl = `${base}/reserva/${resultado.codigo}?token=${resultado.manageToken}`;
  const confirmUrl = `${base}/api/reservas/confirmar?token=${resultado.confirmToken}`;
  const cancelUrl = `${base}/api/reservas/cancelar?token=${resultado.cancelToken}`;
  const notificaciones = prepareBookingNotifications(
    {
      code: resultado.codigo,
      customer: datos.nombre,
      phone: datos.telefono,
      service: resultado.servicio.nombre,
      barber: resultado.barberoNombre,
      date: resultado.cita.inicio_iso.slice(0, 10),
      time: resultado.cita.inicio_iso.slice(11, 16),
      status: "Pendiente de confirmación del cliente",
      manageUrl,
      confirmUrl,
    },
    resultado.cita.id,
  );

  return NextResponse.json(
    {
      ok: true,
      codigo: resultado.codigo,
      estado: "pendiente_cliente",
      cita: {
        codigo: resultado.codigo,
        inicio_iso: resultado.cita.inicio_iso,
        fin_iso: resultado.cita.fin_iso,
        duracion_min: resultado.cita.duracion_min,
        precio_cents: resultado.cita.precio_cents,
        estado: resultado.cita.estado,
        servicio: resultado.servicio.nombre,
        barbero: resultado.barberoNombre,
      },
      confirmationWindowMin: config.confirmationWindowMin,
      manageUrl,
      confirmUrl,
      cancelUrl,
      notificaciones,
      nota:
        "Solicitud recibida. Confirma tu cita desde el enlace enviado; de lo contrario vencerá automáticamente.",
    },
    { status: 201 },
  );
}
