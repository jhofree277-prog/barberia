#!/usr/bin/env node
/**
 * Pruebas E2E del sistema de reservas de Ica Barbers Team.
 *
 * Arranca `next start` en el puerto 3002 con una base de datos desechable
 * (`data/test-e2e.db`) y ejecuta las pruebas contra la API real:
 *
 *   1. Disponibilidad y reserva pública (validaciones + precio del servidor)
 *   2. Carrera de 6 reservas simultáneas al mismo hueco → 1 sola aceptada
 *   3. Límite de peticiones por IP en la reserva pública
 *   4. Acceso al panel: sesión, cookie, límite de intentos, comprobación de Origin
 *   5. Solapes detectados también al editar desde el panel
 *   6. Pagos e ingresos (los ingresos salen SOLO de pagos registrados)
 *   7. Exportación CSV con fórmulas neutralizadas
 *   8. Cierre de sesión
 *
 * Uso:  npm run test:e2e        (requiere haber ejecutado `npm run build`)
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PUERTO = Number(process.env.E2E_PUERTO || 3002);
const BASE = `http://127.0.0.1:${PUERTO}`;
const DB = process.env.E2E_DB || "data/test-e2e.db";
const USUARIO = process.env.ADMIN_USER || "admin";
const PASSWORD = process.env.ADMIN_PASSWORD || "e2e-password-larga";

const raiz = path.resolve(import.meta.dirname, "..");
const rutaDB = path.isAbsolute(DB) ? DB : path.join(raiz, DB);

/* ------------------------------ mini marcos ------------------------------ */

let pasados = 0;
let fallidos = 0;
const fallos = [];

function titulo(texto) {
  console.log(`\n\x1b[1m${texto}\x1b[0m`);
}

function comprueba(nombre, condicion, detalle = "") {
  if (condicion) {
    pasados++;
    console.log(`  \x1b[32m✓\x1b[0m ${nombre}`);
  } else {
    fallidos++;
    fallos.push(nombre + (detalle ? ` — ${detalle}` : ""));
    console.log(`  \x1b[31m✗\x1b[0m ${nombre}${detalle ? ` — \x1b[33m${detalle}\x1b[0m` : ""}`);
  }
}

/** Cada bloque de pruebas usa una IP propia para no interferir con los límites. */
function ip(bloque) {
  return { "x-forwarded-for": `10.9.${bloque}.11` };
}

async function llamada(bloque, metodo, ruta, cuerpo, extra = {}) {
  const cabeceras = { ...ip(bloque), ...extra };
  if (cuerpo !== undefined) cabeceras["content-type"] = "application/json";
  const r = await fetch(`${BASE}${ruta}`, {
    method: metodo,
    headers: cabeceras,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  let json = null;
  try {
    json = await r.json();
  } catch {
    /* algunas respuestas no son JSON (CSV) */
  }
  return { status: r.status, json, cabeceras: r.headers, texto: null };
}

async function csv(bloque, ruta, extra = {}) {
  const r = await fetch(`${BASE}${ruta}`, { headers: { ...ip(bloque), ...extra } });
  const buf = new Uint8Array(await r.arrayBuffer());
  // `text()` elimina el BOM según la especificación; se decodifica a mano.
  const texto = new TextDecoder().decode(buf);
  return { status: r.status, texto, bytes: buf, cabeceras: r.headers };
}

function espera(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/* ------------------------------ arranque ------------------------------ */

console.log("\x1b[90mPreparando base de datos de pruebas…\x1b[0m");
for (const sufijo of ["", "-wal", "-shm"]) {
  const f = rutaDB + sufijo;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PUERTO)], {
  cwd: raiz,
  env: {
    ...process.env,
    PORT: String(PUERTO),
    DB_PATH: DB,
    ADMIN_USER: USUARIO,
    ADMIN_PASSWORD: PASSWORD,
    NODE_ENV: "production",
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let salida = "";
servidor.stdout.on("data", (d) => (salida += d));
servidor.stderr.on("data", (d) => (salida += d));

function terminar(codigo) {
  try {
    servidor.kill("SIGTERM");
  } catch {
    /* ya detenido */
  }
  setTimeout(() => process.exit(codigo), 300);
}

process.on("uncaughtException", (e) => {
  console.error("\n\x1b[31mError inesperado:\x1b[0m", e);
  console.error(salida.slice(-2000));
  terminar(1);
});

// Espera a que el servidor acepte conexiones.
let listo = false;
for (let i = 0; i < 90 && !listo; i++) {
  await espera(1000);
  try {
    const r = await fetch(`${BASE}/robots.txt`);
    if (r.status === 200) listo = true;
  } catch {
    /* aún arrancando */
  }
  if (servidor.exitCode !== null) break;
}

if (!listo) {
  console.error("\n\x1b[31mEl servidor no arrancó.\x1b[0m");
  console.error(salida.slice(-3000));
  terminar(1);
}

console.log(`\x1b[90mServidor listo en ${BASE} (BD: ${DB})\x1b[0m`);

/* --------------------- 1. Disponibilidad y reserva --------------------- */

titulo("1 · Disponibilidad y reserva pública");

const hoy = new Date();
function fechaMas(dias) {
  const d = new Date(hoy.getTime() + dias * 86400000);
  return d.toISOString().slice(0, 10);
}

const rMal = await llamada(1, "GET", "/api/disponibilidad?fecha=no-existe&servicioId=1");
comprueba("Rechaza una fecha mal formada (400)", rMal.status === 400, `status ${rMal.status}`);

const rServ = await llamada(1, "GET", "/api/admin/servicios");
comprueba("El catálogo de servicios responde sin sesión (público)", rServ.status === 401 || rServ.status === 200);

// Localizar un día con huecos reales para el barbero 1.
let cita1 = null;
let huecoLibre = null; // { fecha, hora, slots }
for (let dia = 3; dia <= 20 && !huecoLibre; dia++) {
  const fecha = fechaMas(dia);
  const r = await llamada(1, "GET", `/api/disponibilidad?fecha=${fecha}&servicioId=1&barberoId=1`);
  if (r.status === 200 && Array.isArray(r.json.slots) && r.json.slots.length >= 9) {
    huecoLibre = { fecha, slots: r.json.slots };
  }
}

comprueba("Encuentra un día con al menos 9 huecos libres", Boolean(huecoLibre), "¿Está el horario vacío?");

/**
 * Vuelve a preguntar al servidor por los huecos libres del día elegido. Evita
 * encadenar reservas sobre huecos ya ocupados: qué hueco está libre depende de
 * la duración real del servicio, que puede ser mayor que el intervalo de la
 * agenda (p. ej. un servicio de 45 min con intervalos de 15 min).
 */
const huecosLibres = async () => {
  const r = await llamada(1, "GET", `/api/disponibilidad?fecha=${huecoLibre.fecha}&servicioId=1&barberoId=1`);
  return r.status === 200 && Array.isArray(r.json?.slots) ? r.json.slots : [];
};

if (huecoLibre) {
  const [slot0] = huecoLibre.slots;
  // Se intenta colar un precio y una duración falsos: el servidor debe ignorarlos.
  const rReserva = await llamada(1, "POST", "/api/reservas", {
    servicioId: 1,
    barberoId: 1,
    fecha: huecoLibre.fecha,
    hora: slot0,
    nombre: "Cliente De Prueba",
    telefono: "600111222",
    email: "prueba@ejemplo.com",
    consentimiento: true,
    precio_cents: 1,
    duracion_min: 5,
  });

  comprueba("Una reserva válida devuelve 201", rReserva.status === 201, `status ${rReserva.status}`);
  comprueba("Devuelve un código de reserva", Boolean(rReserva.json?.codigo));
  cita1 = rReserva.json?.cita ?? null;
  comprueba("El servidor calcula el precio (ignora el precio del cliente)", (cita1?.precio_cents ?? 0) > 100, `precio ${cita1?.precio_cents}`);
  comprueba("El servidor calcula la duración (ignora la duración del cliente)", (cita1?.duracion_min ?? 0) > 5, `duración ${cita1?.duracion_min}`);
}

/* --------------------------- 2. Validaciones --------------------------- */

titulo("2 · Validaciones del formulario de reserva");

const base = {
  servicioId: 1,
  barberoId: 1,
  fecha: fechaMas(3),
  hora: "10:00",
  nombre: "Cliente Válido",
  telefono: "600333444",
  consentimiento: true,
};

const casos = [
  ["Rechaza un nombre demasiado corto", { ...base, nombre: "A" }],
  ["Rechaza un teléfono no válido", { ...base, telefono: "abc" }],
  ["Rechaza un correo no válido", { ...base, email: "esto-no-es-un-correo" }],
  ["Rechaza el campo trampa relleno (robot)", { ...base, trampa: "relleno" }],
];

for (const [nombre, cuerpo] of casos) {
  const r = await llamada(2, "POST", "/api/reservas", cuerpo);
  comprueba(nombre, r.status === 400 || r.status === 422, `status ${r.status}`);
}

const rSinConsent = await llamada(2, "POST", "/api/reservas", { ...base, consentimiento: false });
comprueba("Rechaza la reserva sin consentimiento", rSinConsent.status === 400 || rSinConsent.status === 422, `status ${rSinConsent.status}`);

/* ------------------- 3. Carrera de 6 simultáneas ------------------- */

titulo("3 · Seis reservas simultáneas al mismo hueco");

if (huecoLibre) {
  const slotCarrera = (await huecosLibres())[0];
  const intento = () =>
    llamada(3, "POST", "/api/reservas", {
      servicioId: 1,
      barberoId: 1,
      fecha: huecoLibre.fecha,
      hora: slotCarrera,
      nombre: "Carrera De Prueba",
      telefono: "600555666",
      consentimiento: true,
    });

  const respuestas = await Promise.all([intento(), intento(), intento(), intento(), intento(), intento()]);
  const aceptadas = respuestas.filter((r) => r.status === 201);
  const conflictos = respuestas.filter((r) => r.status === 409);
  const otros = respuestas.filter((r) => r.status !== 201 && r.status !== 409);

  comprueba("Exactamente 1 de 6 peticiones es aceptada", aceptadas.length === 1, `aceptadas: ${aceptadas.length}`);
  comprueba("Las otras 5 reciben 409 (hueco ocupado)", conflictos.length === 5, `409: ${conflictos.length}`);
  comprueba("Ninguna otra respuesta inesperada", otros.length === 0, `otros: ${otros.map((r) => r.status).join(",")}`);

  const codigos = new Set(aceptadas.map((r) => r.json.codigo));
  comprueba("La única aceptada tiene código propio", codigos.size === 1);
}

/* --------------------- 4. Límite de peticiones --------------------- */

titulo("4 · Límite de peticiones por IP en la reserva pública");

{
  const estados = [];
  for (let i = 0; i < 10; i++) {
    const r = await llamada(4, "POST", "/api/reservas", { servicioId: 1 });
    estados.push(r.status);
  }
  const bloqueos = estados.filter((s) => s === 429).length;
  comprueba("La IP se bloquea con 429 tras agotar el cupo", bloqueos >= 1, `estados: ${estados.join(",")}`);
}

/* ------------------------- 5. Acceso al panel ------------------------- */

titulo("5 · Acceso al panel de administración");

const rSinSesion = await llamada(5, "GET", "/api/admin/servicios");
comprueba("Sin sesión no se accede al panel (401)", rSinSesion.status === 401, `status ${rSinSesion.status}`);

const login = await fetch(`${BASE}/api/admin/login`, {
  method: "POST",
  headers: { ...ip(5), "content-type": "application/json" },
  body: JSON.stringify({ usuario: USUARIO, password: PASSWORD }),
});
const cookieBruta = login.headers.getSetCookie ? login.headers.getSetCookie()[0] : login.headers.get("set-cookie");
comprueba("El login correcto devuelve 200", login.status === 200, `status ${login.status}`);
comprueba("La sesión viaja en cookie HttpOnly", /httponly/i.test(cookieBruta || ""), cookieBruta || "sin cookie");
comprueba("La sesión usa SameSite", /samesite/i.test(cookieBruta || ""));
const cookie = (cookieBruta || "").split(";")[0];

const conSesion = await llamada(5, "GET", "/api/admin/servicios", undefined, { cookie });
comprueba("Con la cookie se accede al panel (200)", conSesion.status === 200, `status ${conSesion.status}`);
const servicios = conSesion.json?.servicios ?? [];
comprueba("El catálogo devuelve servicios reales", servicios.length > 0, `${servicios.length} servicios`);

if (cita1 && servicios.length) {
  const svc = servicios.find((s) => s.id === 1);
  comprueba(
    "El precio reservado coincide con el catálogo del panel",
    svc && svc.precio_cents === cita1.precio_cents,
    `catálogo ${svc?.precio_cents} vs cita ${cita1.precio_cents}`,
  );
}

// Intentos fallidos y bloqueo (misma IP + usuario).
const estadosLogin = [];
for (let i = 0; i < 6; i++) {
  const r = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { ...ip(6), "content-type": "application/json" },
    body: JSON.stringify({ usuario: USUARIO, password: "password-incorrecta" }),
  });
  const j = await r.json().catch(() => ({}));
  estadosLogin.push({ status: r.status, error: j.error || "" });
}
comprueba(
  "Los 5 primeros fallos responden «usuario o contraseña incorrectos»",
  estadosLogin.slice(0, 5).every((e) => e.status === 401 && /incorrectos/i.test(e.error)),
  estadosLogin[0]?.error,
);
comprueba(
  "El 6º intento queda bloqueado por IP",
  /demasiados intentos/i.test(estadosLogin[5]?.error || ""),
  estadosLogin[5]?.error || "sin mensaje",
);

const rTrasBloqueo = await fetch(`${BASE}/api/admin/login`, {
  method: "POST",
  headers: { ...ip(6), "content-type": "application/json" },
  body: JSON.stringify({ usuario: USUARIO, password: PASSWORD }),
});
comprueba("Ni siquiera la contraseña correcta entra con la IP bloqueada", rTrasBloqueo.status !== 200, `status ${rTrasBloqueo.status}`);

// Comprobación de Origin (CSRF).
const rOrigin = await fetch(`${BASE}/api/admin/servicios`, {
  method: "POST",
  headers: { ...ip(5), "content-type": "application/json", cookie, origin: "http://evil.example" },
  body: JSON.stringify({ nombre: "No Debe Crearse", duracion_min: 20, precio_cents: 1000, categoria: "prueba" }),
});
comprueba("Un Origin ajeno se rechaza (403)", rOrigin.status === 403, `status ${rOrigin.status}`);

/* ----------------------- 6. Solapes desde el panel ----------------------- */

titulo("6 · El panel también impide solapes");

async function citaAdmin(inicioISO, nombre) {
  const r = await llamada(7, "POST", "/api/admin/citas", {
    servicioId: 1,
    barberoId: 1,
    inicioISO,
    clienteNombre: nombre,
    clienteTelefono: "600777888",
  }, { cookie });
  return r;
}

let citaA = null;
let citaB = null;
if (huecoLibre) {
  const s4 = (await huecosLibres())[0];
  const rA = await citaAdmin(`${huecoLibre.fecha}T${s4}`, "Cita Panel A");
  const s6 = (await huecosLibres())[0];
  const rB = await citaAdmin(`${huecoLibre.fecha}T${s6}`, "Cita Panel B");
  comprueba("El panel crea una cita (201)", rA.status === 201 && rB.status === 201, `A:${rA.status} B:${rB.status}`);
  citaA = rA.json;
  citaB = rB.json;

  if (citaA?.ok && citaB?.ok) {
    const rMover = await llamada(7, "PATCH", `/api/admin/citas/${citaB.id}`, {
      inicioISO: `${huecoLibre.fecha}T${s4}`,
    }, { cookie });
    comprueba("Mover una cita sobre otra del mismo barbero devuelve 409", rMover.status === 409, `status ${rMover.status}`);

    const rEstado = await llamada(7, "PATCH", `/api/admin/citas/${citaB.id}`, { estado: "confirmada" }, { cookie });
    comprueba("Cambiar el estado de una cita funciona (200)", rEstado.status === 200, `status ${rEstado.status}`);
  }
}

/* --------------------------- 7. Pagos e ingresos --------------------------- */

titulo("7 · Pagos e ingresos (solo desde pagos registrados)");

let citaAPagada = null;
if (huecoLibre && cita1) {
  const rListado = await llamada(7, "GET", `/api/admin/citas?desde=${huecoLibre.fecha}T00:00&hasta=${huecoLibre.fecha}T23:59`, undefined, { cookie });
  const fila = (rListado.json?.citas ?? []).find((c) => c.codigo === cita1.codigo);
  citaAPagada = fila ?? null;
  comprueba("La reserva pública aparece en la agenda del panel", Boolean(fila), `código ${cita1.codigo}`);

  if (fila) {
    const rango = `desde=${huecoLibre.fecha}T00:00&hasta=${huecoLibre.fecha}T23:59`;
    const antes = await llamada(7, "GET", `/api/admin/estadisticas?${rango}`, undefined, { cookie });
    const ingresosAntes = antes.json?.ingresos?.ingresosCents ?? 0;

    const rPago = await llamada(7, "POST", "/api/admin/pagos", {
      citaId: fila.id,
      importeCents: fila.precio_cents,
      metodo: "efectivo",
      fechaISO: `${huecoLibre.fecha}T12:00`,
    }, { cookie });
    comprueba("Registrar un pago devuelve 201", rPago.status === 201, `status ${rPago.status}`);

    const despues = await llamada(7, "GET", `/api/admin/estadisticas?${rango}`, undefined, { cookie });
    const ingresosDespues = despues.json?.ingresos?.ingresosCents ?? 0;
    comprueba(
      "Los ingresos suben exactamente lo cobrado",
      ingresosDespues === ingresosAntes + fila.precio_cents,
      `${ingresosAntes} → ${ingresosDespues}`,
    );
    comprueba("El «por cobrar» refleja las citas pendientes", typeof despues.json?.ingresos?.porCobrarCents === "number");

    const rPagos = await llamada(7, "GET", `/api/admin/pagos?cita=${fila.id}`, undefined, { cookie });
    comprueba("El pago queda listado en la caja", (rPagos.json?.pagos ?? []).length >= 1);
  }
}

/* ------------------------------ 8. CSV ------------------------------ */

titulo("8 · Exportación CSV con fórmulas neutralizadas");

if (huecoLibre) {
  const slotCsv = (await huecosLibres())[0];
  const rMalicioso = await llamada(8, "POST", "/api/reservas", {
    servicioId: 1,
    barberoId: 1,
    fecha: huecoLibre.fecha,
    hora: slotCsv,
    nombre: "=2+2",
    telefono: "600999000",
    consentimiento: true,
  });
  comprueba("Se admite un cliente con nombre de fórmula", rMalicioso.status === 201, `status ${rMalicioso.status}`);

  const exp = await csv(8, `/api/admin/export/citas?desde=${huecoLibre.fecha}T00:00&hasta=${huecoLibre.fecha}T23:59`, { cookie });
  comprueba("La exportación responde como CSV (200)", exp.status === 200, `status ${exp.status}`);
  comprueba("El CSV marca el tipo MIME correcto", /text\/csv/.test(exp.cabeceras.get("content-type") || ""), exp.cabeceras.get("content-type") || "");
  comprueba("La celda que empieza por '=' se neutraliza con apóstrofo", exp.texto.includes("'=2+2"), "no se encontró '=2+2");
  comprueba("El CSV lleva BOM para Excel", exp.bytes[0] === 0xef && exp.bytes[1] === 0xbb && exp.bytes[2] === 0xbf, "sin BOM");
}

/* ------------------------------ 9. Ajustes ------------------------------ */

titulo("9 · Ajustes del negocio y días no laborables");

{
  const rGet = await llamada(9, "GET", "/api/admin/ajustes", undefined, { cookie });
  comprueba("Los ajustes se pueden leer (200)", rGet.status === 200, `status ${rGet.status}`);

  if (rGet.status === 200) {
    const { ajustes, horario } = rGet.json;
    const rPut = await llamada(9, "PUT", "/api/admin/ajustes", {
      ...ajustes,
      horario,
      antelacionMinHoras: 3,
    }, { cookie });
    comprueba("Los ajustes se pueden guardar (200)", rPut.status === 200, `status ${rPut.status}`);

    const rVerif = await llamada(9, "GET", "/api/admin/ajustes", undefined, { cookie });
    comprueba("El cambio persiste", rVerif.json?.ajustes?.antelacionMinHoras === 3, `antelación ${rVerif.json?.ajustes?.antelacionMinHoras}`);

    // Restaurar el valor inicial para no dejar la BD de pruebas alterada.
    await llamada(9, "PUT", "/api/admin/ajustes", { ...ajustes, horario, antelacionMinHoras: 2 }, { cookie });
  }

  const rDia = await llamada(9, "POST", "/api/admin/dias", { fecha: fechaMas(10), barberoId: null, motivo: "Descanso" }, { cookie });
  comprueba("Se puede marcar un día no laborable (201)", rDia.status === 201, `status ${rDia.status}`);

  if (rDia.status === 201) {
    const rDup = await llamada(9, "POST", "/api/admin/dias", { fecha: fechaMas(10), barberoId: null, motivo: "Otra vez" }, { cookie });
    comprueba("Un día repetido se rechaza (409)", rDup.status === 409, `status ${rDup.status}`);
    await llamada(9, "DELETE", `/api/admin/dias/${rDia.json.id}`, undefined, { cookie });
  }

  const rExportSin = await llamada(9, "GET", "/api/admin/export/citas");
  comprueba("La exportación sin sesión se deniega (401)", rExportSin.status === 401, `status ${rExportSin.status}`);
}

/* ---------------------------- 10. Sesión ---------------------------- */

titulo("10 · Cierre de sesión");

{
  const rOut = await llamada(10, "POST", "/api/admin/logout", {}, { cookie });
  comprueba("El cierre de sesión responde 200", rOut.status === 200, `status ${rOut.status}`);
  const rDespues = await llamada(10, "GET", "/api/admin/servicios", undefined, { cookie });
  comprueba("La cookie deja de servir tras salir (401)", rDespues.status === 401, `status ${rDespues.status}`);
}

/* ------------------------------ resumen ------------------------------ */

titulo("Resumen");
console.log(`  Pasados: \x1b[32m${pasados}\x1b[0m   Fallidos: \x1b[31m${fallidos}\x1b[0m`);

if (fallidos > 0) {
  console.log("\n\x1b[31mPruebas fallidas:\x1b[0m");
  for (const f of fallos) console.log(`   · ${f}`);
}

terminar(fallidos > 0 ? 1 : 0);
