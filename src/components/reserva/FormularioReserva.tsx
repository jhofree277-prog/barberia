"use client";

/** Reserva en 4 pasos: servicio → barbero → fecha y hora → datos → confirmación.
 * El precio y la duración los calcula el servidor; el cliente solo elige. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, Loader2 } from "lucide-react";
import { precio, fechaLarga } from "@/lib/formato";
import { negocio } from "@/config/negocio";
import { BARBEROS_DEMO } from "@/config/galeria";
import type { Barbero, Servicio } from "@/server/tipos";

interface Props {
  servicios: Servicio[];
  barberos: Barbero[];
  barberoPreseleccionado: number | null;
}

type Paso = 1 | 2 | 3 | 4;

interface DatosFormulario {
  nombre: string;
  telefono: string;
  email: string;
  notas: string;
  consentimiento: boolean;
  trampa: string;
}

const VACIO: DatosFormulario = {
  nombre: "",
  telefono: "",
  email: "",
  notas: "",
  consentimiento: false,
  trampa: "",
};

const PASOS: { n: Paso; texto: string }[] = [
  { n: 1, texto: "Servicio" },
  { n: 2, texto: "Barbero" },
  { n: 3, texto: "Hora" },
  { n: 4, texto: "Tus datos" },
];

interface Notificaciones {
  customerLink?: string;
  businessLink?: string;
  sent?: boolean;
  mode?: string;
}

interface Resultado {
  codigo: string;
  inicio_iso: string;
  fin_iso: string;
  precio_cents: number;
  servicio: string;
  barbero: string;
  confirmationWindowMin: number;
  notificaciones: Notificaciones | null;
}

interface Alternativa {
  fecha: string;
  hora: string;
  texto: string;
}

const WHATSAPP_NUMERO = negocio.contacto.whatsapp.replace(/[^\d]/g, "") || "51958357436";
const WHATSAPP_TEXTO = negocio.contacto.telefono || "+51 958 357 436";

/** El servidor devuelve alternativas como ISO local (`YYYY-MM-DDTHH:mm`). */
function parsearAlternativas(valores: unknown): Alternativa[] {
  if (!Array.isArray(valores)) return [];
  return valores.flatMap((valor) => {
    if (typeof valor !== "string") return [];
    const coincidencia = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(valor);
    if (!coincidencia) return [];
    const [, fecha, hora] = coincidencia;
    return [{ fecha, hora, texto: `${fechaLarga(`${fecha}T12:00`)} · ${hora}` }];
  });
}

export default function FormularioReserva({ servicios, barberos, barberoPreseleccionado }: Props) {
  const [paso, setPaso] = useState<Paso>(1);
  const [servicio, setServicio] = useState<Servicio | null>(null);
  const [barberoId, setBarberoId] = useState<number | null>(barberoPreseleccionado);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [datos, setDatos] = useState<DatosFormulario>(VACIO);
  const [slots, setSlots] = useState<string[]>([]);
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [errorSlots, setErrorSlots] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [alternativas, setAlternativas] = useState<Alternativa[]>([]);
  const [horaAplicada, setHoraAplicada] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  /** Conserva la hora elegida cuando una alternativa cambia de fecha. */
  const horaPreseleccionada = useRef<string | null>(null);

  const hoy = useMemo(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, []);
  const maxFecha = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, []);

  // Preselección de servicio desde la home ("Reservar cita" ya no llega aquí)
  useEffect(() => {
    if (barberoPreseleccionado) setPaso(1);
  }, [barberoPreseleccionado]);

  // Carga de disponibilidad (siempre desde el servidor)
  useEffect(() => {
    if (!servicio || !fecha) {
      setSlots([]);
      return;
    }
    let vivo = true;
    const preservar = horaPreseleccionada.current;
    setCargandoSlots(true);
    setErrorSlots(null);
    if (!preservar) setHora("");
    const params = new URLSearchParams({
      fecha,
      servicioId: String(servicio.id),
      barberoId: barberoId ? String(barberoId) : "any",
    });
    fetch(`/api/disponibilidad?${params}`)
      .then((r) => r.json())
      .then((j) => {
        if (!vivo) return;
        if (j.ok) {
          setSlots(j.slots);
          if (preservar && j.slots.includes(preservar)) setHora(preservar);
          else setHora("");
        } else {
          setSlots([]);
          setHora("");
          setErrorSlots(j.error || "No se pudo cargar la disponibilidad.");
        }
      })
      .catch(() => {
        if (vivo) {
          setSlots([]);
          setHora("");
          setErrorSlots("No se pudo conectar con el servidor. Reintenta.");
        }
      })
      .finally(() => {
        if (vivo) {
          if (horaPreseleccionada.current === preservar) horaPreseleccionada.current = null;
          setCargandoSlots(false);
        }
      });
    return () => {
      vivo = false;
    };
  }, [servicio, fecha, barberoId]);

  const barberoElegido = barberos.find((b) => b.id === barberoId) || null;

  const enviar = useCallback(async () => {
    if (!servicio || !hora || !fecha) return;
    setEnviando(true);
    setErrorEnvio(null);
    setAlternativas([]);
    setHoraAplicada(null);
    try {
      const r = await fetch("/api/reservas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          servicioId: servicio.id,
          barberoId: barberoId ?? null,
          fecha,
          hora,
          nombre: datos.nombre,
          telefono: datos.telefono,
          email: datos.email,
          notas: datos.notas,
          consentimiento: datos.consentimiento,
          trampa: datos.trampa,
        }),
      });
      const j = await r.json();
      if (r.status === 409) {
        setErrorEnvio(j.error || "Ese horario ya no está disponible. Elige una alternativa.");
        setAlternativas(parsearAlternativas(j.alternativas));
        return;
      }
      if (!r.ok || !j.ok) {
        setErrorEnvio(j.error || "No se pudo completar la reserva.");
        return;
      }
      setResultado({
        ...j.cita,
        confirmationWindowMin: Number(j.confirmationWindowMin) || 15,
        notificaciones: j.notificaciones ?? null,
      });
    } catch {
      setErrorEnvio("Error de conexión. Reintenta en unos segundos.");
    } finally {
      setEnviando(false);
    }
  }, [servicio, barberoId, fecha, hora, datos]);

  /* --------------------------- Pantalla de confirmación --------------------------- */
  if (resultado) {
    return (
      <main id="contenido" className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-5 py-20 md:px-10">
        <p className="etiqueta mb-6 flex items-center gap-3">
          <span className="inline-block h-px w-10 bg-ascua" aria-hidden="true" />
          Solicitud recibida
        </p>
        <h1 className="display text-[clamp(2.6rem,7vw,4.5rem)] text-hueso">
          Casi tuyo<span className="text-ascua">.</span>
        </h1>
        <div className="mt-10 border borde-fino bg-carbon-2 p-6 md:p-10">
          <p className="etiqueta">Código de reserva</p>
          <p className="display mt-2 text-5xl tracking-wide text-ascua md:text-6xl">{resultado.codigo}</p>
          <dl className="mt-8 grid grid-cols-1 gap-4 border-t borde-fino pt-6 sm:grid-cols-2">
            <div>
              <dt className="etiqueta">Cuándo</dt>
              <dd className="mt-1 text-hueso">
                {fechaLarga(resultado.inicio_iso)} · {resultado.inicio_iso.split("T")[1]}–{resultado.fin_iso.split("T")[1]}
              </dd>
            </div>
            <div>
              <dt className="etiqueta">Con quién</dt>
              <dd className="mt-1 text-hueso">{resultado.barbero}</dd>
            </div>
            <div>
              <dt className="etiqueta">Servicio</dt>
              <dd className="mt-1 text-hueso">{resultado.servicio}</dd>
            </div>
            <div>
              <dt className="etiqueta">Precio</dt>
              <dd className="mt-1 text-hueso">{precio(resultado.precio_cents)}</dd>
            </div>
          </dl>
          <p className="mt-8 border-l-2 border-oro/70 bg-carbon-3/50 p-4 text-sm leading-relaxed text-hueso/90">
            <strong className="font-semibold">Solicitud enviada.</strong> Debes confirmarla en un
            plazo de {resultado.confirmationWindowMin} minutos desde el enlace de WhatsApp que
            enviamos a tu número; si no se confirma a tiempo, la solicitud expirará y el hueco se
            liberará. Guarda tu código para cualquier consulta.
          </p>
          <div className="mt-6 flex flex-wrap gap-3" aria-label="Enlaces de confirmación por WhatsApp">
            {resultado.notificaciones?.customerLink ? (
              <a
                href={resultado.notificaciones.customerLink}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-oro px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-carbon transition-colors hover:bg-oro-claro"
              >
                Confirmar por WhatsApp
              </a>
            ) : (
              <a
                href={`https://wa.me/${WHATSAPP_NUMERO}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-oro px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-carbon transition-colors hover:bg-oro-claro"
              >
                Escribir al WhatsApp {WHATSAPP_TEXTO}
              </a>
            )}
            {resultado.notificaciones?.businessLink ? (
              <a
                href={resultado.notificaciones.businessLink}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-oro/60 px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-oro transition-colors hover:bg-oro/10"
              >
                Avisar al negocio
              </a>
            ) : null}
          </div>
        </div>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/" className="bg-ascua px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-carbon hover:bg-ascua-2">
            Volver a la web
          </Link>
          <button
            type="button"
            onClick={() => {
              setResultado(null);
              setPaso(1);
              setServicio(null);
              setHora("");
              setFecha("");
              setDatos(VACIO);
            }}
            className="border border-hueso/25 px-6 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-hueso hover:bg-hueso hover:text-carbon"
          >
            Reservar otra cita
          </button>
        </div>
      </main>
    );
  }

  /* --------------------------------- Formulario --------------------------------- */
  return (
    <main id="contenido" className="mx-auto min-h-dvh max-w-[1400px] px-5 py-16 md:px-10 md:py-20">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <Link href="/" className="etiqueta mb-4 block text-cemento hover:text-hueso">
            ← Volver
          </Link>
          <h1 className="display text-[clamp(2.6rem,6vw,4.5rem)] text-hueso">Reservar cita</h1>
        </div>
        <ol className="flex flex-wrap gap-4" aria-label="Progreso de la reserva">
          {PASOS.map((p) => (
            <li
              key={p.n}
              aria-current={paso === p.n ? "step" : undefined}
              className={`etiqueta flex items-center gap-2 ${paso >= p.n ? "text-hueso" : "text-cemento-2"}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center border ${paso > p.n ? "border-ascua bg-ascua text-carbon" : "borde-fino"}`}>
                {paso > p.n ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : p.n}
              </span>
              {p.texto}
            </li>
          ))}
        </ol>
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {/* Paso 1 — Servicio */}
          {paso === 1 && (
            <section aria-label="Elegir servicio">
              <h2 className="etiqueta mb-4 border-b borde-fino pb-3">Paso 1 — Elige el servicio</h2>
              <ul className="divide-y divide-cemento-2/30">
                {servicios.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setServicio(s);
                        setPaso(2);
                      }}
                      className="group flex w-full items-baseline justify-between gap-6 py-5 text-left transition-colors hover:bg-carbon-2"
                    >
                      <span>
                        <span className="display block text-2xl text-hueso group-hover:text-ascua">{s.nombre}</span>
                        <span className="mt-1 block max-w-md text-sm text-cemento">{s.descripcion}</span>
                        <span className="etiqueta mt-2 block text-cemento-2">{s.duracion_min} min</span>
                      </span>
                      <span className="display shrink-0 text-2xl text-hueso">{precio(s.precio_cents)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-xs text-cemento-2">
                Precios en soles (S/) según la carta del negocio. El importe y la duración
                finales se calculan en el servidor al reservar.
              </p>
            </section>
          )}

          {/* Paso 2 — Barbero */}
          {paso === 2 && (
            <section aria-label="Elegir barbero">
              <h2 className="etiqueta mb-4 border-b borde-fino pb-3">Paso 2 — ¿Con quién?</h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setBarberoId(null);
                      setPaso(3);
                    }}
                    className={`flex h-full w-full flex-col justify-between border p-5 text-left transition-colors ${
                      barberoId === null ? "border-ascua bg-carbon-2" : "borde-fino hover:border-hueso/50"
                    }`}
                  >
                    <span className="display text-xl text-hueso">El mejor disponible</span>
                    <span className="mt-2 text-sm text-cemento">
                      Te asignamos al barbero libre a esa hora. Suele haber más huecos.
                    </span>
                  </button>
                </li>
                {barberos.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setBarberoId(b.id);
                        setPaso(3);
                      }}
                      className={`flex h-full w-full gap-4 border p-3 text-left transition-colors ${
                        barberoId === b.id ? "border-ascua bg-carbon-2" : "borde-fino hover:border-hueso/50"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={b.foto || BARBEROS_DEMO[barberos.indexOf(b) % BARBEROS_DEMO.length].avatar}
                        alt=""
                        loading="lazy"
                        width={96}
                        height={120}
                        className="h-24 w-20 shrink-0 object-cover grayscale"
                      />
                      <span>
                        <span className="display block text-lg text-hueso">{b.nombre}</span>
                        <span className="etiqueta mt-1 block text-cemento-2">{b.especialidad}</span>
                        <span className="mt-2 block text-xs leading-relaxed text-cemento">{b.descripcion}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <BotonVolver onClick={() => setPaso(1)} />
            </section>
          )}

          {/* Paso 3 — Fecha y hora */}
          {paso === 3 && (
            <section aria-label="Elegir fecha y hora">
              <h2 className="etiqueta mb-4 border-b borde-fino pb-3">Paso 3 — ¿Cuándo?</h2>
              <label className="etiqueta block" htmlFor="fecha">
                Fecha
              </label>
              <input
                id="fecha"
                type="date"
                min={hoy}
                max={maxFecha}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="mt-2 w-full max-w-xs border borde-fino bg-carbon-2 px-4 py-3 text-hueso [color-scheme:dark]"
              />
              <div className="mt-8" aria-live="polite">
                {fecha && cargandoSlots && (
                  <p className="flex items-center gap-2 text-sm text-cemento">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Cargando horas disponibles…
                  </p>
                )}
                {fecha && errorSlots && (
                  <p className="border-l-2 border-ascua bg-carbon-2 p-4 text-sm text-hueso/90">{errorSlots}</p>
                )}
                {fecha && !cargandoSlots && !errorSlots && slots.length === 0 && (
                  <p className="border border-dashed border-cemento-2/70 p-6 text-sm text-cemento">
                    No quedan franjas libres ese día. Prueba otra fecha u otro barbero.
                  </p>
                )}
                {fecha && slots.length > 0 && (
                  <>
                    <p className="etiqueta mb-3">{slots.length} huecos libres</p>
                    <ul className="flex flex-wrap gap-2">
                      {slots.map((h) => (
                        <li key={h}>
                          <button
                            type="button"
                            onClick={() => {
                              setHora(h);
                              setPaso(4);
                            }}
                            className={`min-w-[4.5rem] border px-3 py-2.5 text-sm font-medium transition-colors ${
                              hora === h
                                ? "border-ascua bg-ascua text-carbon"
                                : "borde-fino text-hueso hover:border-hueso/60"
                            }`}
                          >
                            {h}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <BotonVolver onClick={() => setPaso(2)} />
            </section>
          )}

          {/* Paso 4 — Datos */}
          {paso === 4 && (
            <section aria-label="Tus datos">
              <h2 className="etiqueta mb-4 border-b borde-fino pb-3">Paso 4 — Tus datos</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  enviar();
                }}
                className="space-y-6"
                noValidate
              >
                <Campo etiqueta="Nombre *" id="nombre">
                  <input
                    id="nombre"
                    type="text"
                    required
                    autoComplete="name"
                    value={datos.nombre}
                    onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
                    className="w-full border borde-fino bg-carbon-2 px-4 py-3 text-hueso"
                  />
                </Campo>
                <Campo etiqueta="Teléfono *" id="telefono">
                  <input
                    id="telefono"
                    type="tel"
                    required
                    autoComplete="tel"
                    inputMode="tel"
                    value={datos.telefono}
                    onChange={(e) => setDatos({ ...datos, telefono: e.target.value })}
                    className="w-full border borde-fino bg-carbon-2 px-4 py-3 text-hueso"
                  />
                </Campo>
                <Campo etiqueta="Correo electrónico (opcional)" id="email">
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={datos.email}
                    onChange={(e) => setDatos({ ...datos, email: e.target.value })}
                    className="w-full border borde-fino bg-carbon-2 px-4 py-3 text-hueso"
                  />
                </Campo>
                <Campo etiqueta="Notas para el barbero (opcional)" id="notas">
                  <textarea
                    id="notas"
                    rows={3}
                    value={datos.notas}
                    onChange={(e) => setDatos({ ...datos, notas: e.target.value })}
                    className="w-full resize-none border borde-fino bg-carbon-2 px-4 py-3 text-hueso"
                  />
                </Campo>

                {/* Campo trampa antirrobots: oculto para personas */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="empresa">Empresa</label>
                  <input
                    id="empresa"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={datos.trampa}
                    onChange={(e) => setDatos({ ...datos, trampa: e.target.value })}
                  />
                </div>

                <label className="flex items-start gap-3 text-sm leading-relaxed text-cemento">
                  <input
                    type="checkbox"
                    required
                    checked={datos.consentimiento}
                    onChange={(e) => setDatos({ ...datos, consentimiento: e.target.checked })}
                    className="mt-1 h-5 w-5 shrink-0 accent-oro"
                  />
                  <span>
                    He leído y acepto el <Link href="/aviso-privacidad" className="underline hover:text-hueso">aviso de
                    privacidad</Link>. Mis datos se usarán solo para gestionar esta cita. *
                  </span>
                </label>

                {errorEnvio && (
                  <p role="alert" className="border-l-2 border-oro bg-carbon-2 p-4 text-sm text-hueso">
                    {errorEnvio}
                  </p>
                )}

                {alternativas.length > 0 && (
                  <div className="border border-oro/40 bg-carbon-2 p-4" aria-live="polite">
                    <p className="etiqueta mb-3 text-oro">Horarios alternativos disponibles</p>
                    <ul className="flex flex-wrap gap-2">
                      {alternativas.map((a) => (
                        <li key={`${a.fecha}T${a.hora}`}>
                          <button
                            type="button"
                            onClick={() => {
                              if (a.fecha !== fecha) horaPreseleccionada.current = a.hora;
                              setFecha(a.fecha);
                              setHora(a.hora);
                              setAlternativas([]);
                              setErrorEnvio(null);
                              setHoraAplicada(a.texto);
                            }}
                            className="min-w-[8rem] border border-oro/60 px-3 py-2 text-sm text-hueso transition-colors hover:bg-oro hover:text-carbon"
                          >
                            {a.texto}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-cemento">
                      Al elegir una alternativa se actualiza tu reserva sin volver a empezar; vuelve a enviar la solicitud.
                    </p>
                  </div>
                )}

                {horaAplicada && (
                  <p role="status" className="border-l-2 border-oro bg-carbon-3/60 p-3 text-sm text-hueso">
                    Nueva hora seleccionada: {horaAplicada}. Revisa tus datos y vuelve a enviar la solicitud.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="submit"
                    disabled={enviando}
                    className="flex items-center gap-2 bg-ascua px-8 py-4 text-sm font-semibold uppercase tracking-[0.2em] text-hueso transition-colors hover:bg-ascua-2 disabled:opacity-60"
                  >
                    {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Enviar solicitud
                  </button>
                  <button type="button" onClick={() => setPaso(3)} className="text-sm text-cemento underline hover:text-hueso">
                    Cambiar hora
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>

        {/* Resumen lateral */}
        <aside className="lg:col-span-4 lg:col-start-9">
          <div className="grano sticky top-24 border borde-fino bg-carbon-2 p-6">
            <h2 className="etiqueta mb-4">Tu reserva</h2>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="etiqueta text-cemento-2">Servicio</dt>
                <dd className="mt-1 text-hueso">{servicio ? servicio.nombre : "— sin elegir —"}</dd>
              </div>
              <div>
                <dt className="etiqueta text-cemento-2">Barbero</dt>
                <dd className="mt-1 text-hueso">
                  {servicio ? (barberoElegido ? barberoElegido.nombre : "El mejor disponible") : "—"}
                </dd>
              </div>
              <div>
                <dt className="etiqueta text-cemento-2">Fecha y hora</dt>
                <dd className="mt-1 text-hueso">
                  {fecha && hora ? `${fechaLarga(fecha)} · ${hora}` : "—"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t borde-fino pt-4">
                <dt className="etiqueta text-cemento-2">Duración</dt>
                <dd className="text-hueso">{servicio ? `${servicio.duracion_min} min` : "—"}</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="etiqueta text-cemento-2">Precio</dt>
                <dd className="display text-2xl text-hueso">{servicio ? precio(servicio.precio_cents) : "—"}</dd>
              </div>
            </dl>
            <p className="mt-6 border-t borde-fino pt-4 text-xs leading-relaxed text-cemento-2">
              La solicitud queda <strong className="text-hueso">pendiente de confirmación del cliente</strong>:
              debes confirmarla por WhatsApp en 15 minutos; después pasa a pendiente de aprobación
              del negocio. El precio y la duración finales los calcula el servidor al reservar.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

function Campo({ etiqueta, id, children }: { etiqueta: string; id: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="etiqueta mb-2 block">
        {etiqueta}
      </label>
      {children}
    </div>
  );
}

function BotonVolver({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-8 inline-flex items-center gap-2 text-sm text-cemento underline hover:text-hueso"
    >
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      Volver al paso anterior
    </button>
  );
}
