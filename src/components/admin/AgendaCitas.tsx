"use client";

/** Agenda del panel: día / semana / mes, filtros, detalle con acciones, pagos y alta.
 * Todas las escrituras pasan por /api/admin/* con validación de solapes en servidor. */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Check,
  Ban,
  CircleCheck,
  Clock,
  UserX,
  User,
  Scissors,
  Wallet,
  Trash2,
  Search,
  Loader2,
} from "lucide-react";
import type { Barbero, EstadoCita, MetodoPago, Servicio } from "@/server/tipos";
import { soles, precio, fechaLarga } from "@/lib/formato";

interface CitaAdmin {
  id: number;
  codigo: string;
  cliente_id: number;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_email: string | null;
  servicio_id: number;
  servicio_nombre: string;
  barbero_id: number;
  barbero_nombre: string;
  inicio_iso: string;
  fin_iso: string;
  duracion_min: number;
  precio_cents: number;
  pagado_cents: number;
  estado: EstadoCita;
  notas: string | null;
}

interface PagoAdmin {
  id: number;
  importe_cents: number;
  metodo: string;
  fecha_iso: string;
  nota: string | null;
}

type Vista = "dia" | "semana" | "mes";

interface Props {
  servicios: Servicio[];
  barberos: Barbero[];
}

const ESTADOS: { id: EstadoCita | ""; texto: string }[] = [
  { id: "", texto: "Todos" },
  { id: "pendiente_cliente", texto: "Pendientes de confirmación del cliente" },
  { id: "pendiente_admin", texto: "Pendientes de aprobación" },
  { id: "confirmada", texto: "Confirmadas" },
  { id: "rechazada", texto: "Rechazadas" },
  { id: "cancelada", texto: "Canceladas" },
  { id: "atendida", texto: "Atendidas" },
  { id: "no_show", texto: "Cliente ausente" },
  { id: "expirada", texto: "Expiradas" },
];

const ETIQUETA_ESTADO: Record<EstadoCita, string> = {
  pendiente_cliente: "Pendiente de confirmación del cliente",
  pendiente_admin: "Pendiente de aprobación",
  confirmada: "Confirmada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
  atendida: "Atendida",
  no_show: "Cliente ausente",
  expirada: "Expirada",
};


function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function sumar(d: Date, dias: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + dias);
  return c;
}
function diaSemanaLargo(n: number): string {
  return ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][n] ?? "";
}

export default function AgendaCitas({ servicios, barberos }: Props) {
  const [vista, setVista] = useState<Vista>("dia");
  const [ancla, setAncla] = useState(() => iso(new Date()));
  const [estado, setEstado] = useState<EstadoCita | "">("");
  const [barberoFiltro, setBarberoFiltro] = useState<number | "">("");
  const [busqueda, setBusqueda] = useState("");
  const [citas, setCitas] = useState<CitaAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const [alta, setAlta] = useState(false);
  const [avisos, setAvisos] = useState<string | null>(null);

  const rango = useMemo(() => {
    const base = new Date(`${ancla}T12:00`);
    if (vista === "dia") {
      return { desde: `${ancla}T00:00`, hasta: `${ancla}T23:59` };
    }
    if (vista === "semana") {
      const lunes = sumar(base, -((base.getDay() + 6) % 7));
      return { desde: `${iso(lunes)}T00:00`, hasta: `${iso(sumar(lunes, 6))}T23:59` };
    }
    const primero = new Date(base.getFullYear(), base.getMonth(), 1);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return { desde: `${iso(primero)}T00:00`, hasta: `${iso(ultimo)}T23:59` };
  }, [vista, ancla]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const p = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta });
      if (estado) p.set("estado", estado);
      if (barberoFiltro) p.set("barbero", String(barberoFiltro));
      if (busqueda.trim()) p.set("q", busqueda.trim());
      const r = await fetch(`/api/admin/citas?${p}`);
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.error || "Error cargando la agenda");
      setCitas(j.citas);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error cargando la agenda");
    } finally {
      setCargando(false);
    }
  }, [rango.desde, rango.hasta, estado, barberoFiltro, busqueda]);

  useEffect(() => {
    const t = setTimeout(cargar, 250); // debounce de la búsqueda
    return () => clearTimeout(t);
  }, [cargar]);

  const citaAbierta = citas.find((c) => c.id === abiertaId) ?? null;

  const moverAncla = (paso: number) => {
    const base = new Date(`${ancla}T12:00`);
    if (vista === "dia") setAncla(iso(sumar(base, paso)));
    else if (vista === "semana") setAncla(iso(sumar(base, 7 * paso)));
    else setAncla(iso(new Date(base.getFullYear(), base.getMonth() + paso, 1)));
  };

  const accionCita = async (id: number, cuerpo: Record<string, unknown>, okMensaje?: string) => {
    try {
      const r = await fetch(`/api/admin/citas/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        setAvisos(j.error || "No se pudo completar la acción.");
        return false;
      }
      setAvisos(okMensaje || "Hecho.");
      await cargar();
      return true;
    } catch {
      setAvisos("Error de conexión.");
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta">Gestión de citas</p>
          <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Agenda</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/admin/export/citas?desde=${rango.desde}&hasta=${rango.hasta}`}
            className="border border-hueso/20 px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-hueso hover:border-ascua"
          >
            CSV
          </a>
          <button
            type="button"
            onClick={() => setAlta(true)}
            className="flex items-center gap-2 bg-ascua px-4 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon hover:bg-ascua-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Nueva cita
          </button>
        </div>
      </header>

      {/* Controles */}
      <div className="flex flex-wrap items-center gap-3 border-b borde-fino pb-4">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => moverAncla(-1)} aria-label="Anterior" className="border border-hueso/20 p-2 text-hueso hover:border-ascua">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setAncla(iso(new Date()))} className="border border-hueso/20 px-3 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-hueso hover:border-ascua">
            Hoy
          </button>
          <button type="button" onClick={() => moverAncla(1)} aria-label="Siguiente" className="border border-hueso/20 p-2 text-hueso hover:border-ascua">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div role="group" aria-label="Vista" className="flex border border-hueso/20">
          {(["dia", "semana", "mes"] as Vista[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVista(v)}
              aria-pressed={vista === v}
              className={`px-3 py-2 text-[0.72rem] uppercase tracking-[0.16em] ${vista === v ? "bg-ascua text-carbon" : "text-cemento hover:text-hueso"}`}
            >
              {v}
            </button>
          ))}
        </div>
        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value as EstadoCita | "")}
          aria-label="Filtrar por estado"
          className="border border-hueso/20 bg-carbon-2 px-3 py-2 text-sm text-hueso"
        >
          {ESTADOS.map((e) => (
            <option key={e.id} value={e.id}>
              {e.texto}
            </option>
          ))}
        </select>
        <select
          value={barberoFiltro}
          onChange={(e) => setBarberoFiltro(e.target.value ? Number(e.target.value) : "")}
          aria-label="Filtrar por barbero"
          className="border border-hueso/20 bg-carbon-2 px-3 py-2 text-sm text-hueso"
        >
          <option value="">Todos los barberos</option>
          {barberos.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nombre}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 border border-hueso/20 px-3 py-2">
          <Search className="h-4 w-4 text-cemento-2" aria-hidden="true" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar cliente, teléfono o código…"
            aria-label="Buscar citas"
            className="w-56 bg-transparent text-sm text-hueso outline-none placeholder:text-cemento-2"
          />
        </div>
      </div>

      {avisos && (
        <p role="status" className="border-l-2 border-ascua bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {avisos}{" "}
          <button type="button" onClick={() => setAvisos(null)} className="ml-2 underline">
            cerrar
          </button>
        </p>
      )}
      {error && <p role="alert" className="border-l-2 border-ascua bg-carbon-2 px-4 py-3 text-sm text-hueso">{error}</p>}

      {cargando ? (
        <p className="flex items-center gap-2 py-16 text-sm text-cemento">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Cargando agenda…
        </p>
      ) : (
        <>
          {vista === "dia" && <VistaDia citas={citas} fecha={ancla} onAbrir={setAbiertaId} />}
          {vista === "semana" && <VistaSemana citas={citas} desde={rango.desde} onAbrir={setAbiertaId} onDia={(f) => { setAncla(f); setVista("dia"); }} />}
          {vista === "mes" && <VistaMes citas={citas} ancla={ancla} onAbrir={setAbiertaId} onDia={(f) => { setAncla(f); setVista("dia"); }} />}
        </>
      )}

      {/* Detalle de cita */}
      {citaAbierta && (
        <DetalleCita
          cita={citaAbierta}
          servicios={servicios}
          barberos={barberos}
          onCerrar={() => setAbiertaId(null)}
          onAccion={accionCita}
          onRefrescar={cargar}
          onAviso={setAvisos}
        />
      )}

      {/* Alta de cita */}
      {alta && (
        <AltaCita
          servicios={servicios}
          barberos={barberos}
          onCerrar={() => setAlta(false)}
          onCreada={() => {
            setAlta(false);
            setAvisos("Cita creada.");
            cargar();
          }}
          onAviso={setAvisos}
        />
      )}
    </div>
  );
}

/* ------------------------------- Vistas ------------------------------- */

function BloqueHora({ cita, onAbrir }: { cita: CitaAdmin; onAbrir: (id: number) => void }) {
  const colores: Record<string, string> = {
    pendiente_cliente: "border-l-estado-aviso",
    pendiente_admin: "border-l-estado-aviso",
    confirmada: "border-l-estado-exito",
    rechazada: "border-l-estado-error",
    cancelada: "border-l-estado-neutro opacity-60",
    atendida: "border-l-oro",
    no_show: "border-l-estado-error",
    expirada: "border-l-estado-neutro opacity-60",
  };
  return (
    <button
      type="button"
      onClick={() => onAbrir(cita.id)}
      className={`block w-full border-l-4 ${colores[cita.estado]} bg-carbon-3 px-3 py-2 text-left transition-colors hover:bg-carbon-3/70`}
    >
      <p className="text-sm font-medium text-hueso">
        {cita.inicio_iso.split("T")[1]} · {cita.cliente_nombre}
      </p>
      <p className="text-xs text-cemento">
        {cita.servicio_nombre} · {cita.barbero_nombre}
      </p>
    </button>
  );
}

function VistaDia({ citas, fecha, onAbrir }: { citas: CitaAdmin[]; fecha: string; onAbrir: (id: number) => void }) {
  const horas = Array.from({ length: 14 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);
  return (
    <section aria-label="Vista de día">
      <h2 className="etiqueta mb-3">{fechaLarga(`${fecha}T12:00`)}</h2>
      <div className="border-t borde-fino">
        {horas.map((h) => {
          const enHora = citas.filter((c) => c.inicio_iso.split("T")[1].slice(0, 2) === h.slice(0, 2));
          return (
            <div key={h} className="grid grid-cols-[4.5rem_1fr] border-b borde-fino">
              <span className="etiqueta py-4 pr-2 text-right text-cemento-2">{h}</span>
              <div className="space-y-1.5 py-2">
                {enHora.length === 0 ? (
                  <span className="block h-6" aria-hidden="true" />
                ) : (
                  enHora.map((c) => <BloqueHora key={c.id} cita={c} onAbrir={onAbrir} />)
                )}
              </div>
            </div>
          );
        })}
      </div>
      {citas.length === 0 && (
        <p className="mt-4 text-sm text-cemento-2">Sin citas ese día.</p>
      )}
    </section>
  );
}

function VistaSemana({ citas, desde, onAbrir, onDia }: { citas: CitaAdmin[]; desde: string; onAbrir: (id: number) => void; onDia: (fecha: string) => void }) {
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${desde}T12:00`);
    d.setDate(d.getDate() + i);
    return iso(d);
  });
  return (
    <section aria-label="Vista de semana" className="overflow-x-auto">
      <div className="grid min-w-[900px] grid-cols-7 gap-2">
        {dias.map((f) => {
          const delDia = citas.filter((c) => c.inicio_iso.startsWith(f));
          return (
            <div key={f} className="border borde-fino">
              <button
                type="button"
                onClick={() => onDia(f)}
                className="block w-full border-b borde-fino px-3 py-2 text-left hover:bg-carbon-2"
              >
                <span className="etiqueta">{diaSemanaLargo(new Date(`${f}T12:00`).getDay())}</span>
                <span className="display block text-xl text-hueso">{f.slice(8)}</span>
              </button>
              <div className="space-y-1.5 p-2">
                {delDia.map((c) => (
                  <BloqueHora key={c.id} cita={c} onAbrir={onAbrir} />
                ))}
                {delDia.length === 0 && <p className="px-1 py-2 text-xs text-cemento-2">—</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function VistaMes({ citas, ancla, onAbrir, onDia }: { citas: CitaAdmin[]; ancla: string; onAbrir: (id: number) => void; onDia: (fecha: string) => void }) {
  const base = new Date(`${ancla}T12:00`);
  const primero = new Date(base.getFullYear(), base.getMonth(), 1);
  const totalDias = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const offset = (primero.getDay() + 6) % 7; // lunes = 0
  const hoy = iso(new Date());

  return (
    <section aria-label="Vista de mes" className="overflow-x-auto">
      <h2 className="etiqueta mb-3">
        {new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric" }).format(base)}
      </h2>
      <div className="grid min-w-[760px] grid-cols-7 gap-1">
        {["L", "M", "X", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="etiqueta py-1 text-center">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }).map((_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: totalDias }, (_, i) => {
          const f = `${ancla.slice(0, 8)}${String(i + 1).padStart(2, "0")}`;
          const delDia = citas.filter((c) => c.inicio_iso.startsWith(f));
          return (
            <button
              key={f}
              type="button"
              onClick={() => (delDia.length === 1 ? onAbrir(delDia[0].id) : onDia(f))}
              className={`min-h-24 border p-2 text-left transition-colors hover:border-ascua ${f === hoy ? "border-ascua" : "borde-fino"}`}
            >
              <span className="display text-lg text-hueso">{i + 1}</span>
              {delDia.length > 0 && (
                <>
                  <span className="mt-1 block text-xs text-cemento">
                    {delDia.length} cita{delDia.length > 1 ? "s" : ""}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {delDia.slice(0, 5).map((c) => (
                      <span
                        key={c.id}
                        className={`h-1.5 w-1.5 ${
                          c.estado === "pendiente_cliente" || c.estado === "pendiente_admin"
                            ? "bg-estado-aviso"
                            : c.estado === "confirmada"
                              ? "bg-estado-exito"
                              : c.estado === "atendida"
                                ? "bg-oro"
                                : c.estado === "rechazada" || c.estado === "no_show"
                                  ? "bg-estado-error"
                                  : "bg-estado-neutro"
                        }`}
                      />
                    ))}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ----------------------------- Detalle de cita ----------------------------- */

function DetalleCita({
  cita,
  servicios,
  barberos,
  onCerrar,
  onAccion,
  onRefrescar,
  onAviso,
}: {
  cita: CitaAdmin;
  servicios: Servicio[];
  barberos: Barbero[];
  onCerrar: () => void;
  onAccion: (id: number, cuerpo: Record<string, unknown>, ok?: string) => Promise<boolean>;
  onRefrescar: () => Promise<void>;
  onAviso: (m: string | null) => void;
}) {
  const [pagos, setPagos] = useState<PagoAdmin[]>([]);
  const [moviendo, setMoviendo] = useState(false);
  const [borrandoPago, setBorrandoPago] = useState<number | null>(null);
  const [formPago, setFormPago] = useState({ importe: (cita.precio_cents - cita.pagado_cents) / 100, metodo: "efectivo" as MetodoPago });

  const cargarPagos = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/pagos?cita=${cita.id}`);
      const j = await r.json();
      setPagos(j.pagos ?? []);
    } catch {
      setPagos([]);
    }
  }, [cita.id]);

  useEffect(() => {
    cargarPagos();
  }, [cargarPagos]);

  const registrarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    const importeCents = Math.round(formPago.importe * 100);
    const r = await fetch("/api/admin/pagos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        citaId: cita.id,
        importeCents,
        metodo: formPago.metodo,
        fechaISO: `${cita.inicio_iso.slice(0, 10)}T12:00`,
      }),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) onAviso(j.error || "No se pudo registrar el pago.");
    else onAviso("Pago registrado.");
    await cargarPagos();
    await onRefrescar();
  };

  const eliminarPago = async (id: number) => {
    setBorrandoPago(id);
    try {
      const r = await fetch(`/api/admin/pagos/${id}`, { method: "DELETE" });
      const j = await r.json();
      if (!r.ok || !j.ok) onAviso(j.error || "No se pudo eliminar el pago.");
      else onAviso("Pago eliminado.");
      await cargarPagos();
      await onRefrescar();
    } finally {
      setBorrandoPago(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-carbon/70" onClick={onCerrar} role="dialog" aria-modal="true" aria-label={`Detalle de la cita ${cita.codigo}`}>
      <div className="h-full w-full max-w-lg overflow-y-auto border-l borde-fino bg-carbon-2 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="etiqueta">{cita.codigo}</p>
            <h2 className="display mt-1 text-3xl text-hueso">{cita.cliente_nombre}</h2>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar detalle" className="p-2 text-cemento hover:text-hueso">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <dl className="mt-6 space-y-3 border-t borde-fino pt-4 text-sm">
          <Dato icono={<Clock className="h-4 w-4" aria-hidden="true" />} etiqueta="Cuándo">
            {fechaLarga(cita.inicio_iso)} · {cita.inicio_iso.split("T")[1]}–{cita.fin_iso.split("T")[1]} ({cita.duracion_min} min)
          </Dato>
          <Dato icono={<Scissors className="h-4 w-4" aria-hidden="true" />} etiqueta="Servicio">
            {cita.servicio_nombre} · {precio(cita.precio_cents)}
          </Dato>
          <Dato icono={<User className="h-4 w-4" aria-hidden="true" />} etiqueta="Barbero">
            {cita.barbero_nombre}
          </Dato>
          <Dato icono={<Wallet className="h-4 w-4" aria-hidden="true" />} etiqueta="Teléfono">
            <a href={`tel:${cita.cliente_telefono}`} className="underline hover:text-hueso">
              {cita.cliente_telefono}
            </a>
            {cita.cliente_email ? <span className="block text-cemento-2">{cita.cliente_email}</span> : null}
          </Dato>
        </dl>

        {cita.notas && <p className="mt-4 border-l-2 border-ascua bg-carbon-3 p-3 text-sm text-hueso/90">Notas: {cita.notas}</p>}

        {/* Estado */}
        <section className="mt-6">
          <h3 className="etiqueta mb-3 border-b borde-fino pb-2">Estado actual: {ETIQUETA_ESTADO[cita.estado] ?? cita.estado}</h3>
          <span className={`badge-estado mb-4 estado-${cita.estado}`}>
            {ETIQUETA_ESTADO[cita.estado] ?? cita.estado}
          </span>
          <div className="flex flex-wrap gap-2">
            <BotonEstado icono={<Check className="h-4 w-4" aria-hidden="true" />} texto="Confirmar" onClick={() => onAccion(cita.id, { estado: "confirmada" }, "Cita confirmada.")} />
            <BotonEstado icono={<Ban className="h-4 w-4" aria-hidden="true" />} texto="Rechazar" onClick={() => onAccion(cita.id, { estado: "rechazada" }, "Cita rechazada.")} />
            <BotonEstado icono={<X className="h-4 w-4" aria-hidden="true" />} texto="Cancelar" onClick={() => onAccion(cita.id, { estado: "cancelada" }, "Cita cancelada. El hueco queda libre.")} />
            <BotonEstado icono={<CircleCheck className="h-4 w-4" aria-hidden="true" />} texto="Marcar atendida" onClick={() => onAccion(cita.id, { estado: "atendida" }, "Cita marcada como atendida.")} />
            <BotonEstado icono={<UserX className="h-4 w-4" aria-hidden="true" />} texto="Marcar no-show" onClick={() => onAccion(cita.id, { estado: "no_show" }, "Cita marcada como cliente ausente.")} />
          </div>
          <p className="mt-2 text-xs text-cemento-2">
            «Cancelar» libera el hueco. «Rechazar» y «Marcar no-show» dejan constancia del motivo.
          </p>
        </section>

        {/* Mover / editar */}
        <section className="mt-6">
          <h3 className="etiqueta mb-3 border-b borde-fino pb-2">Mover o editar</h3>
          {moviendo ? (
            <FormMover
              cita={cita}
              servicios={servicios}
              barberos={barberos}
              onCancelar={() => setMoviendo(false)}
              onGuardar={async (cuerpo) => {
                const ok = await onAccion(cita.id, cuerpo, "Cita actualizada.");
                if (ok) setMoviendo(false);
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setMoviendo(true)}
              className="border border-hueso/20 px-4 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-hueso hover:border-ascua"
            >
              Cambiar fecha, barbero o servicio
            </button>
          )}
          <p className="mt-2 text-xs text-cemento-2">
            El servidor bloquea cualquier movimiento que solape con otra cita de ese barbero.
          </p>
        </section>

        {/* Pagos */}
        <section className="mt-6">
          <h3 className="etiqueta mb-3 border-b borde-fino pb-2">
            Pagos · pagado {soles(cita.pagado_cents)} de {precio(cita.precio_cents)}
          </h3>
          {pagos.length === 0 ? (
            <p className="text-sm text-cemento-2">Sin pagos registrados.</p>
          ) : (
            <ul className="mb-4 divide-y divide-cemento-2/20">
              {pagos.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-cemento">
                    {soles(p.importe_cents)} · <span className="capitalize">{p.metodo}</span>
                    <span className="block text-xs text-cemento-2">{p.fecha_iso.replace("T", " ")}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => eliminarPago(p.id)}
                    disabled={borrandoPago === p.id}
                    aria-label="Eliminar pago"
                    className="p-1.5 text-cemento hover:text-ascua disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {cita.estado !== "cancelada" && (
            <form onSubmit={registrarPago} className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="importe" className="etiqueta mb-1 block">
                  Importe (S/)
                </label>
                <input
                  id="importe"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={formPago.importe}
                  onChange={(e) => setFormPago({ ...formPago, importe: Number(e.target.value) })}
                  className="w-28 border borde-fino bg-carbon px-3 py-2 text-sm text-hueso"
                />
              </div>
              <div>
                <label htmlFor="metodo" className="etiqueta mb-1 block">
                  Método
                </label>
                <select
                  id="metodo"
                  value={formPago.metodo}
                  onChange={(e) => setFormPago({ ...formPago, metodo: e.target.value as MetodoPago })}
                  className="border borde-fino bg-carbon px-3 py-2 text-sm text-hueso"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="yape">Yape</option>
                  <option value="plin">Plin</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              <button type="submit" className="bg-ascua px-4 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-carbon hover:bg-ascua-2">
                Registrar
              </button>
            </form>
          )}
        </section>

        <p className="mt-6 border-t borde-fino pt-4 text-xs text-cemento-2">
          Creada: {cita.inicio_iso ? "" : ""}
          <Link href={`/reserva/${cita.codigo}`} target="_blank" className="underline hover:text-hueso">
            Ver página pública de la cita
          </Link>
        </p>
      </div>
    </div>
  );
}

function Dato({ icono, etiqueta, children }: { icono: React.ReactNode; etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-ascua" aria-hidden="true">
        {icono}
      </span>
      <div>
        <dt className="etiqueta text-cemento-2">{etiqueta}</dt>
        <dd className="text-hueso">{children}</dd>
      </div>
    </div>
  );
}

function BotonEstado({ icono, texto, onClick }: { icono: React.ReactNode; texto: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 border border-hueso/20 px-3 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-hueso transition-colors hover:border-ascua"
    >
      {icono}
      {texto}
    </button>
  );
}

function FormMover({
  cita,
  servicios,
  barberos,
  onCancelar,
  onGuardar,
}: {
  cita: CitaAdmin;
  servicios: Servicio[];
  barberos: Barbero[];
  onCancelar: () => void;
  onGuardar: (cuerpo: Record<string, unknown>) => Promise<void>;
}) {
  const [fecha, setFecha] = useState(cita.inicio_iso.slice(0, 10));
  const [hora, setHora] = useState(cita.inicio_iso.split("T")[1]);
  const [barberoId, setBarberoId] = useState(cita.barbero_id);
  const [servicioId, setServicioId] = useState(cita.servicio_id);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar({ inicioISO: `${fecha}T${hora}`, barberoId, servicioId });
      }}
      className="grid grid-cols-2 gap-3"
    >
      <div>
        <label htmlFor="m-fecha" className="etiqueta mb-1 block">Fecha</label>
        <input id="m-fecha" type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full border borde-fino bg-carbon px-3 py-2 text-sm text-hueso [color-scheme:dark]" />
      </div>
      <div>
        <label htmlFor="m-hora" className="etiqueta mb-1 block">Hora</label>
        <input id="m-hora" type="time" required value={hora} onChange={(e) => setHora(e.target.value)} className="w-full border borde-fino bg-carbon px-3 py-2 text-sm text-hueso [color-scheme:dark]" />
      </div>
      <div>
        <label htmlFor="m-barbero" className="etiqueta mb-1 block">Barbero</label>
        <select id="m-barbero" value={barberoId} onChange={(e) => setBarberoId(Number(e.target.value))} className="w-full border borde-fino bg-carbon px-3 py-2 text-sm text-hueso">
          {barberos.filter((b) => b.activo).map((b) => (
            <option key={b.id} value={b.id}>{b.nombre}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="m-servicio" className="etiqueta mb-1 block">Servicio</label>
        <select id="m-servicio" value={servicioId} onChange={(e) => setServicioId(Number(e.target.value))} className="w-full border borde-fino bg-carbon px-3 py-2 text-sm text-hueso">
          {servicios.filter((s) => s.activo).map((s) => (
            <option key={s.id} value={s.id}>{s.nombre}</option>
          ))}
        </select>
      </div>
      <div className="col-span-2 flex gap-2">
        <button type="submit" className="bg-ascua px-4 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-carbon hover:bg-ascua-2">
          Guardar cambios
        </button>
        <button type="button" onClick={onCancelar} className="border border-hueso/20 px-4 py-2 text-[0.72rem] uppercase tracking-[0.16em] text-cemento hover:text-hueso">
          Cancelar
        </button>
      </div>
    </form>
  );
}

/* ------------------------------- Alta de cita ------------------------------- */

function AltaCita({
  servicios,
  barberos,
  onCerrar,
  onCreada,
  onAviso,
}: {
  servicios: Servicio[];
  barberos: Barbero[];
  onCerrar: () => void;
  onCreada: () => void;
  onAviso: (m: string | null) => void;
}) {
  const activos = barberos.filter((b) => b.activo);
  const [form, setForm] = useState({
    clienteNombre: "",
    clienteTelefono: "",
    clienteEmail: "",
    notas: "",
    servicioId: activos.length ? servicios.filter((s) => s.activo)[0]?.id ?? 0 : 0,
    barberoId: activos[0]?.id ?? 0,
    fecha: new Date().toISOString().slice(0, 10),
    hora: "10:00",
    estado: "pendiente_admin" as EstadoCita,
  });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch("/api/admin/citas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, inicioISO: `${form.fecha}T${form.hora}` }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        setError(j.error || "No se pudo crear la cita.");
        return;
      }
      onCreada();
    } catch {
      setError("Error de conexión.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-carbon/80 p-4" onClick={onCerrar} role="dialog" aria-modal="true" aria-label="Nueva cita">
      <form
        onSubmit={enviar}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto border borde-fino bg-carbon-2 p-6"
      >
        <div className="flex items-start justify-between">
          <h2 className="display text-2xl text-hueso">Nueva cita</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="p-2 text-cemento hover:text-hueso">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="a-nombre" className="etiqueta mb-1 block">Cliente *</label>
            <input id="a-nombre" required value={form.clienteNombre} onChange={(e) => setForm({ ...form, clienteNombre: e.target.value })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso" />
          </div>
          <div>
            <label htmlFor="a-tel" className="etiqueta mb-1 block">Teléfono *</label>
            <input id="a-tel" required inputMode="tel" value={form.clienteTelefono} onChange={(e) => setForm({ ...form, clienteTelefono: e.target.value })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso" />
          </div>
          <div>
            <label htmlFor="a-email" className="etiqueta mb-1 block">Email</label>
            <input id="a-email" type="email" value={form.clienteEmail} onChange={(e) => setForm({ ...form, clienteEmail: e.target.value })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso" />
          </div>
          <div>
            <label htmlFor="a-servicio" className="etiqueta mb-1 block">Servicio *</label>
            <select id="a-servicio" value={form.servicioId} onChange={(e) => setForm({ ...form, servicioId: Number(e.target.value) })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso">
              {servicios.filter((s) => s.activo).map((s) => (
                <option key={s.id} value={s.id}>{s.nombre} · {precio(s.precio_cents)} · {s.duracion_min} min</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="a-barbero" className="etiqueta mb-1 block">Barbero *</label>
            <select id="a-barbero" value={form.barberoId} onChange={(e) => setForm({ ...form, barberoId: Number(e.target.value) })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso">
              {activos.map((b) => (
                <option key={b.id} value={b.id}>{b.nombre}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="a-fecha" className="etiqueta mb-1 block">Fecha *</label>
            <input id="a-fecha" type="date" required value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso [color-scheme:dark]" />
          </div>
          <div>
            <label htmlFor="a-hora" className="etiqueta mb-1 block">Hora *</label>
            <input id="a-hora" type="time" required value={form.hora} onChange={(e) => setForm({ ...form, hora: e.target.value })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso [color-scheme:dark]" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="a-estado" className="etiqueta mb-1 block">Estado inicial</label>
            <select id="a-estado" value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value as EstadoCita })} className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso">
              {ESTADOS.filter((e) => e.id !== "").map((e) => (
                <option key={e.id} value={e.id}>
                  {e.texto}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="a-notas" className="etiqueta mb-1 block">Notas</label>
            <textarea id="a-notas" rows={2} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} className="w-full resize-none border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso" />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 border-l-2 border-ascua bg-carbon px-4 py-3 text-sm text-hueso">{error}</p>
        )}

        <p className="mt-4 text-xs text-cemento-2">
          El servidor calculará precio y duración desde el servicio elegido y rechazará solapes.
        </p>

        <div className="mt-5 flex gap-2">
          <button type="submit" disabled={enviando} className="flex items-center gap-2 bg-ascua px-5 py-2.5 text-[0.72rem] uppercase tracking-[0.16em] text-carbon hover:bg-ascua-2 disabled:opacity-60">
            {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Crear cita
          </button>
          <button type="button" onClick={onCerrar} className="border border-hueso/20 px-5 py-2.5 text-[0.72rem] uppercase tracking-[0.16em] text-cemento hover:text-hueso">
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
