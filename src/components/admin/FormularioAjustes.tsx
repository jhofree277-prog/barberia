"use client";

/** Ajustes del negocio: horario global, reglas de reserva, días no laborables
 * y cambio de contraseña. Todo se escribe en el servidor. */
import { useEffect, useState } from "react";
import type { AjustesReserva, Barbero, DiaNoLaborable, HorarioSemanal } from "@/server/tipos";
import EditorHorario from "./EditorHorario";
import { X } from "lucide-react";

interface Estado {
  ajustes: AjustesReserva;
  horario: HorarioSemanal;
  dias: DiaNoLaborable[];
  barberos: Barbero[];
}

/** Valores vigentes por defecto; el endpoint puede devolver solo parte de
 * ellos durante la migración, por eso se combinan con estos. */
const AJUSTES_POR_DEFECTO: AjustesReserva = {
  antelacionMinHoras: 2,
  diasReservables: 30,
  intervaloMin: 50,
  confirmationWindowMin: 15,
  holdMinutes: 15,
  gracePeriodMin: 10,
  reminderHoursBefore: 2,
  whatsappNumber: "51958357436",
  address: "Calle Bolívar #235",
  addressReference: "Frente a la Catedral de la Plaza de Armas",
  city: "Ica",
  country: "PE",
  mapsUrl: "",
  logoUrl: "/media/legends/logo.svg",
  noShowRestrictionCount: 3,
};

export default function FormularioAjustes({ usuario }: { usuario: string }) {
  const [datos, setDatos] = useState<Estado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [nuevoDia, setNuevoDia] = useState({ fecha: "", barberoId: "", motivo: "" });
  const [pass, setPass] = useState({ actual: "", nueva: "", repetir: "" });

  useEffect(() => {
    let vivo = true;
    Promise.all([
      fetch("/api/admin/ajustes").then((r) => r.json()),
      fetch("/api/admin/dias").then((r) => r.json()),
      fetch("/api/admin/barberos").then((r) => r.json()),
    ]).then(([a, d, b]) => {
      if (!vivo) return;
      setDatos({
        ajustes: { ...AJUSTES_POR_DEFECTO, ...(a.ajustes ?? {}) },
        horario: a.horario,
        dias: d.dias ?? [],
        barberos: b.barberos ?? [],
      });
    });
    return () => {
      vivo = false;
    };
  }, []);

  const guardarHorario = async () => {
    if (!datos) return;
    setGuardando(true);
    setError(null);
    setAviso(null);
    const r = await fetch("/api/admin/ajustes", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...datos.ajustes, horario: datos.horario }),
    });
    const j = await r.json();
    setGuardando(false);
    if (!r.ok || !j.ok) setError(j.error || "No se pudieron guardar los ajustes.");
    else setAviso("Horario y reglas guardados.");
  };

  const anadirDia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!datos) return;
    setError(null);
    const r = await fetch("/api/admin/dias", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fecha: nuevoDia.fecha,
        barberoId: nuevoDia.barberoId ? Number(nuevoDia.barberoId) : null,
        motivo: nuevoDia.motivo,
      }),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) {
      setError(j.error || "No se pudo añadir el día.");
      return;
    }
    const lista = await fetch("/api/admin/dias").then((x) => x.json());
    setDatos({ ...datos, dias: lista.dias });
    setNuevoDia({ fecha: "", barberoId: "", motivo: "" });
    setAviso("Día no laborable añadido. Las citas existentes en esa fecha no se cancelan solas; revísalas en la agenda.");
  };

  const borrarDia = async (id: number) => {
    if (!datos) return;
    const r = await fetch(`/api/admin/dias/${id}`, { method: "DELETE" });
    if (r.ok) setDatos({ ...datos, dias: datos.dias.filter((d) => d.id !== id) });
  };

  const cambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAviso(null);
    if (pass.nueva !== pass.repetir) {
      setError("La contraseña nueva no coincide en los dos campos.");
      return;
    }
    const r = await fetch("/api/admin/perfil", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passwordActual: pass.actual, passwordNueva: pass.nueva }),
    });
    const j = await r.json();
    if (!r.ok || !j.ok) setError(j.error || "No se pudo cambiar la contraseña.");
    else {
      setAviso("Contraseña actualizada.");
      setPass({ actual: "", nueva: "", repetir: "" });
    }
  };

  if (!datos) return <p className="text-sm text-cemento">Cargando ajustes…</p>;

  return (
    <div className="space-y-8">
      <header>
        <p className="etiqueta">Panel</p>
        <h1 className="display mt-1 text-4xl text-hueso md:text-5xl">Ajustes</h1>
      </header>
      {aviso && (
        <p role="status" className="border-l-2 border-hueso bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {aviso}
        </p>
      )}
      {error && (
        <p role="alert" className="border-l-2 border-ascua bg-carbon-2 px-4 py-3 text-sm text-hueso">
          {error}
        </p>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="etiqueta">Identidad y contacto oficiales</p>
            <h2 className="display mt-1 text-3xl text-hueso">LEGENDS BARBERSHOP</h2>
          </div>
          <button
            type="button"
            onClick={guardarHorario}
            disabled={guardando}
            className="bg-oro px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon transition-colors hover:bg-oro-claro disabled:opacity-60"
          >
            {guardando ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="WhatsApp oficial (solo dígitos)"
            valor={datos.ajustes.whatsappNumber}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, whatsappNumber: v } })}
            ayuda="Ejemplo: 51958357436. Se usa para los enlaces de confirmación."
          />
          <CampoTexto
            etiqueta="Dirección"
            valor={datos.ajustes.address}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, address: v } })}
          />
          <CampoTexto
            etiqueta="Referencia de la dirección"
            valor={datos.ajustes.addressReference}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, addressReference: v } })}
          />
          <div className="grid grid-cols-2 gap-4">
            <CampoTexto
              etiqueta="Ciudad"
              valor={datos.ajustes.city}
              onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, city: v } })}
            />
            <CampoTexto
              etiqueta="País"
              valor={datos.ajustes.country}
              onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, country: v } })}
            />
          </div>
          <CampoTexto
            etiqueta="URL de Google Maps"
            valor={datos.ajustes.mapsUrl}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, mapsUrl: v } })}
          />
          <CampoTexto
            etiqueta="URL del logo original"
            valor={datos.ajustes.logoUrl}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, logoUrl: v } })}
          />
          <div>
            <label htmlFor="logo-archivo" className="etiqueta mb-1 block">
              Subir logotipo original de Legends (JPG, PNG, WebP o SVG)
            </label>
            <input
              id="logo-archivo"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
              onChange={async (e) => {
                const archivo = e.target.files?.[0];
                if (!archivo) return;
                const fd = new FormData();
                fd.set("archivo", archivo);
                const r = await fetch("/api/admin/uploads", { method: "POST", body: fd });
                const j = await r.json();
                if (r.ok && j.ok) {
                  setDatos({ ...datos, ajustes: { ...datos.ajustes, logoUrl: j.url } });
                  setAviso("Logo subido. Guarda los ajustes para aplicarlo.");
                } else setError(j.error || "No se pudo subir el logo.");
              }}
            />
            <p className="mt-1 text-xs text-cemento-2">
              El logotipo original se usa en la cabecera y como referencia para los avatares.
            </p>
          </div>
        </div>
      </section>

      <section>
        <p className="etiqueta">Reglas de reserva y confirmación</p>
        <h2 className="display mt-1 text-3xl text-hueso">Reservas</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Campo
            etiqueta="Antelación mínima (h)"
            valor={datos.ajustes.antelacionMinHoras}
            min={0}
            max={48}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, antelacionMinHoras: v } })}
          />
          <Campo
            etiqueta="Días reservables"
            valor={datos.ajustes.diasReservables}
            min={1}
            max={365}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, diasReservables: v } })}
          />
          <Campo
            etiqueta="Intervalo de franja (min)"
            valor={datos.ajustes.intervaloMin}
            min={5}
            max={120}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, intervaloMin: v } })}
          />
          <Campo
            etiqueta="Ventana confirmación cliente (min)"
            valor={datos.ajustes.confirmationWindowMin}
            min={1}
            max={1440}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, confirmationWindowMin: v } })}
          />
          <Campo
            etiqueta="Tolerancia de llegada (min)"
            valor={datos.ajustes.gracePeriodMin}
            min={0}
            max={120}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, gracePeriodMin: v } })}
          />
          <Campo
            etiqueta="Recordatorio antes (h)"
            valor={datos.ajustes.reminderHoursBefore}
            min={1}
            max={168}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, reminderHoursBefore: v } })}
          />
          <Campo
            etiqueta="Retención de cupo (min)"
            valor={datos.ajustes.holdMinutes}
            min={0}
            max={240}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, holdMinutes: v } })}
          />
          <Campo
            etiqueta="No-show para restringir"
            valor={datos.ajustes.noShowRestrictionCount}
            min={1}
            max={20}
            onChange={(v) => setDatos({ ...datos, ajustes: { ...datos.ajustes, noShowRestrictionCount: v } })}
          />
        </div>
        <p className="mt-3 text-xs text-cemento-2">
          La ventana de confirmación se comunica al cliente en el enlace de WhatsApp; el cupo se
          libera automáticamente si no confirma a tiempo.
        </p>
      </section>

      <section>
        <h2 className="display mb-4 text-3xl text-hueso">Horario global</h2>
        <EditorHorario
          horario={datos.horario}
          onChange={(h) => setDatos({ ...datos, horario: h })}
        />
        <p className="mt-3 text-xs text-cemento-2">
          Los barberos sin horario propio siguen esta tabla. El servidor la aplica a la hora de
          calcular los huecos libres.
        </p>
      </section>

      <section>
        <p className="etiqueta">Fechas cerradas</p>
        <h2 className="display mt-1 text-3xl text-hueso">Días no laborables</h2>
        <form onSubmit={anadirDia} className="mt-4 grid gap-3 border borde-fino bg-carbon-2 p-5 sm:grid-cols-4">
          <div>
            <label htmlFor="d-fecha" className="etiqueta mb-1 block">
              Fecha
            </label>
            <input
              id="d-fecha"
              type="date"
              required
              value={nuevoDia.fecha}
              onChange={(e) => setNuevoDia({ ...nuevoDia, fecha: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso [color-scheme:dark]"
            />
          </div>
          <div>
            <label htmlFor="d-barbero" className="etiqueta mb-1 block">
              Alcance
            </label>
            <select
              id="d-barbero"
              value={nuevoDia.barberoId}
              onChange={(e) => setNuevoDia({ ...nuevoDia, barberoId: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
            >
              <option value="">Todo el negocio</option>
              {datos.barberos.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="d-motivo" className="etiqueta mb-1 block">
              Motivo (opcional)
            </label>
            <input
              id="d-motivo"
              value={nuevoDia.motivo}
              onChange={(e) => setNuevoDia({ ...nuevoDia, motivo: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full bg-ascua px-4 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-carbon transition-colors hover:bg-ascua-2"
            >
              Añadir
            </button>
          </div>
        </form>

        <ul className="mt-4 border-t borde-fino">
          {datos.dias.map((d) => (
            <li key={d.id} className="flex items-center gap-3 border-b borde-fino py-3 text-sm">
              <span className="text-hueso">{d.fecha}</span>
              <span className="text-cemento-2">
                {d.barbero_id
                  ? datos.barberos.find((b) => b.id === d.barbero_id)?.nombre ?? "un barbero"
                  : "todo el negocio"}
                {d.motivo ? ` · ${d.motivo}` : ""}
              </span>
              <button
                type="button"
                onClick={() => borrarDia(d.id)}
                aria-label={`Quitar ${d.fecha}`}
                className="ml-auto p-2 text-cemento-2 transition-colors hover:text-ascua"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
          {datos.dias.length === 0 && (
            <li className="py-4 text-sm text-cemento-2">No hay fechas cerradas marcadas.</li>
          )}
        </ul>
      </section>

      <section className="border borde-fino bg-carbon-2 p-5">
        <p className="etiqueta">Seguridad</p>
        <h2 className="display mt-1 text-3xl text-hueso">Contraseña de acceso</h2>
        <p className="mt-2 text-xs text-cemento-2">
          Conectado como <span className="text-hueso">{usuario}</span>. Se guarda con hash scrypt; la
          contraseña nunca viaja en claro más allá de esta petición.
        </p>
        <form onSubmit={cambiarPassword} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="p-actual" className="etiqueta mb-1 block">
              Actual
            </label>
            <input
              id="p-actual"
              type="password"
              autoComplete="current-password"
              required
              value={pass.actual}
              onChange={(e) => setPass({ ...pass, actual: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
            />
          </div>
          <div>
            <label htmlFor="p-nueva" className="etiqueta mb-1 block">
              Nueva (mín. 8)
            </label>
            <input
              id="p-nueva"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={pass.nueva}
              onChange={(e) => setPass({ ...pass, nueva: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
            />
          </div>
          <div>
            <label htmlFor="p-repetir" className="etiqueta mb-1 block">
              Repetir
            </label>
            <input
              id="p-repetir"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={pass.repetir}
              onChange={(e) => setPass({ ...pass, repetir: e.target.value })}
              className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="border border-hueso/20 px-5 py-2.5 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-hueso transition-colors hover:border-ascua"
            >
              Cambiar contraseña
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Campo({
  etiqueta,
  valor,
  min,
  max,
  onChange,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="border borde-fino bg-carbon-2 p-5">
      <label className="etiqueta mb-2 block">{etiqueta}</label>
      <input
        type="number"
        min={min}
        max={max}
        value={valor}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso [color-scheme:dark]"
      />
    </div>
  );
}

function CampoTexto({
  etiqueta,
  valor,
  onChange,
  ayuda,
}: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  ayuda?: string;
}) {
  return (
    <div className="border borde-fino bg-carbon-2 p-5">
      <label className="etiqueta mb-2 block">{etiqueta}</label>
      <input
        type="text"
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border borde-fino bg-carbon px-3 py-2.5 text-sm text-hueso"
      />
      {ayuda ? <p className="mt-2 text-xs text-cemento-2">{ayuda}</p> : null}
    </div>
  );
}
