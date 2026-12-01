import Link from "next/link";
import type { Metadata } from "next";
import { estadisticas } from "@/server/repos/estadisticas";
import { resumenIngresos } from "@/server/repos/pagos";
import { listarCitas } from "@/server/repos/citas";
import type { EstadoCita } from "@/server/tipos";
import { combinar, fechaTexto, hoyISO, horaTexto, sumarDias } from "@/server/utilidades/fechas";
import { soles } from "@/lib/formato";

export const metadata: Metadata = { title: "Resumen — Panel LEGENDS BARBERSHOP" };

/** Etiquetas y colores del flujo vigente de reservas. */
const ESTADOS: { id: EstadoCita; texto: string }[] = [
  { id: "pendiente_cliente", texto: "Pendiente de confirmación del cliente" },
  { id: "pendiente_admin", texto: "Pendiente de aprobación" },
  { id: "confirmada", texto: "Confirmada" },
  { id: "rechazada", texto: "Rechazada" },
  { id: "cancelada", texto: "Cancelada" },
  { id: "atendida", texto: "Atendida" },
  { id: "no_show", texto: "Cliente ausente" },
  { id: "expirada", texto: "Expirada" },
];

const INACTIVOS: EstadoCita[] = ["cancelada", "rechazada", "expirada", "no_show"];

function nEstado(porEstado: Record<EstadoCita, number>, estado: EstadoCita): number {
  return Number(porEstado?.[estado]) || 0;
}

function sumaEstados(porEstado: Record<EstadoCita, number>, estados: EstadoCita[]): number {
  return estados.reduce((total, e) => total + nEstado(porEstado, e), 0);
}

/** Resumen del panel: datos reales de la BD, sin cifras inventadas. */
export default function Resumen() {
  const hoy = hoyISO();
  const desde = combinar(sumarDias(hoy, -30), "00:00");
  const hasta = combinar(sumarDias(hoy, 1), "00:00");
  const est = estadisticas(desde, hasta);
  const ingresos = resumenIngresos(desde, hasta);

  const citasHoy = listarCitas({
    desde: combinar(hoy, "00:00"),
    hasta: combinar(sumarDias(hoy, 1), "00:00"),
  });
  const proximas = listarCitas({
    desde: combinar(hoy, "00:00"),
    hasta: combinar(sumarDias(hoy, 7), "23:59"),
  })
    .filter((c) => !INACTIVOS.includes(c.estado))
    .slice(0, 8);

  const actividad = listarCitas({ desde, hasta })
    .slice()
    .sort((a, b) => b.creado_iso.localeCompare(a.creado_iso))
    .slice(0, 6);

  const pendientes = sumaEstados(est.porEstado, ["pendiente_cliente", "pendiente_admin"]);
  const totalCitas = ESTADOS.reduce((total, e) => total + nEstado(est.porEstado, e.id), 0);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">Panel LEGENDS · {fechaTexto(`${hoy}T12:00`)}</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Resumen</h1>
        </div>
        <a
          href={`/api/admin/export/citas?desde=${desde}&hasta=${hasta}`}
          className="border border-oro/40 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-oro transition-colors hover:bg-oro/10"
        >
          Exportar CSV
        </a>
      </header>

      {/* Cifras reales del día */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tarjeta etiqueta="Citas de hoy" valor={String(citasHoy.length)} acento />
        <Tarjeta etiqueta="Pendientes (30 d)" valor={String(pendientes)} acento={pendientes > 0} />
        <Tarjeta etiqueta="Citas (30 d)" valor={String(totalCitas)} />
        <Tarjeta etiqueta="Próximas (7 d)" valor={String(proximas.length)} />
      </div>

      {/* Estado de las citas: solo datos reales agregados */}
      <section className="border borde-fino bg-carbon-2">
        <h2 className="etiqueta border-b borde-fino px-6 py-4">Actividad de reservas · últimos 30 días</h2>
        <ul className="grid grid-cols-2 gap-px bg-carbon-3/60 sm:grid-cols-4">
          {ESTADOS.map((e) => (
            <li key={e.id} className="bg-carbon-2 px-5 py-4">
              <span className={`badge-estado ${e.id}`}>{e.texto}</span>
              <p className="display mt-3 text-3xl text-hueso">{nEstado(est.porEstado, e.id)}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Ingresos: solo desde pagos registrados */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Ingresos (pagos registrados)</p>
          <p className="display mt-2 text-4xl text-hueso">{soles(ingresos.ingresosCents)}</p>
          <p className="mt-2 text-xs text-cemento-2">
            Se calculan solo desde pagos registrados, nunca desde el precio de las citas.
          </p>
        </div>
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Por cobrar</p>
          <p className="display mt-2 text-4xl text-oro">{soles(ingresos.porCobrarCents)}</p>
          <p className="mt-2 text-xs text-cemento-2">
            Precio de citas activas aún sin cobrar íntegramente.
          </p>
        </div>
        <div className="grano border borde-fino bg-carbon-2 p-6">
          <p className="etiqueta">Por método</p>
          {ingresos.porMetodo.length === 0 ? (
            <p className="mt-3 text-sm text-cemento-2">Sin pagos en el periodo.</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm">
              {ingresos.porMetodo.map((m) => (
                <li key={m.metodo} className="flex justify-between text-cemento">
                  <span className="capitalize">{m.metodo}</span>
                  <span className="text-hueso">{soles(m.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Próximas citas */}
        <section className="border borde-fino bg-carbon-2">
          <h2 className="etiqueta border-b borde-fino px-6 py-4">Próximas citas (7 días)</h2>
          {proximas.length === 0 ? (
            <p className="px-6 py-8 text-sm text-cemento-2">
              No hay citas programadas.{" "}
              <Link href="/admin/citas" className="text-oro underline hover:text-oro-claro">
                Crear una desde la agenda
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-cemento-2/20">
              {proximas.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm">
                  <div>
                    <p className="text-hueso">
                      {c.cliente_nombre} · {c.servicio_nombre}
                    </p>
                    <p className="text-cemento-2">
                      {fechaTexto(c.inicio_iso)} {horaTexto(c.inicio_iso)} · {c.barbero_nombre}
                    </p>
                  </div>
                  <BadgeEstado estado={c.estado} />
                </li>
              ))}
            </ul>
          )}
          <div className="border-t borde-fino px-6 py-3">
            <Link href="/admin/citas" className="text-[0.72rem] uppercase tracking-[0.16em] text-cemento hover:text-hueso">
              Ver agenda completa →
            </Link>
          </div>
        </section>

        {/* Resumen de actividad real */}
        <section className="border borde-fino bg-carbon-2">
          <h2 className="etiqueta border-b borde-fino px-6 py-4">Últimas solicitudes registradas</h2>
          {actividad.length === 0 ? (
            <p className="px-6 py-8 text-sm text-cemento-2">Todavía no hay solicitudes registradas.</p>
          ) : (
            <ul className="divide-y divide-cemento-2/20">
              {actividad.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 px-6 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate text-hueso">{c.cliente_nombre} · {c.servicio_nombre}</p>
                    <p className="text-xs text-cemento-2">
                      Creada {c.creado_iso.replace("T", " ")} · {fechaTexto(c.inicio_iso)}
                    </p>
                  </div>
                  <BadgeEstado estado={c.estado} />
                </li>
              ))}
            </ul>
          )}

          <h3 className="etiqueta border-b border-t borde-fino px-6 py-4">Servicios más pedidos</h3>
          {est.serviciosMasPedidos.length === 0 ? (
            <p className="px-6 py-6 text-sm text-cemento-2">Todavía no hay citas registradas.</p>
          ) : (
            <ul className="px-6 py-4">
              {est.serviciosMasPedidos.map((s) => {
                const max = est.serviciosMasPedidos[0].n || 1;
                return (
                  <li key={s.nombre} className="py-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-hueso">{s.nombre}</span>
                      <span className="text-cemento-2">{s.n} citas</span>
                    </div>
                    <div className="mt-1.5 h-1.5 bg-carbon-3">
                      <div className="h-full bg-oro" style={{ width: `${(s.n / max) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Tarjeta({ etiqueta, valor, acento }: { etiqueta: string; valor: string; acento?: boolean }) {
  return (
    <div className="grano border borde-fino bg-carbon-2 p-6">
      <p className="etiqueta">{etiqueta}</p>
      <p className={`display mt-2 text-4xl ${acento ? "text-oro" : "text-hueso"}`}>{valor}</p>
    </div>
  );
}

function BadgeEstado({ estado }: { estado: EstadoCita | string }) {
  const texto = ESTADOS.find((e) => e.id === estado)?.texto ?? String(estado);
  const clase = ESTADOS.some((e) => e.id === estado) ? estado : "cancelada";
  return <span className={`badge-estado ${clase}`}>{texto}</span>;
}
