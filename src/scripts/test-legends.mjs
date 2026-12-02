#!/usr/bin/env node
/**
 * Legends Barbershop — 16-case E2E suite.
 * Starts `next start` with a disposable SQLite DB and exercises the real APIs.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const PUERTO = Number(process.env.E2E_PUERTO || 3003);
const BASE = `http://127.0.0.1:${PUERTO}`;
const DB = "data/test-legends.db";
const ADMIN = "admin";
const PASSWORD = "legends-e2e-password-2026";
const raiz = path.resolve(import.meta.dirname, "..");
const rutaDB = path.join(raiz, DB);

let pasados = 0, fallidos = 0;
function ok(nombre, condicion, detalle = "") {
  if (condicion) { pasados++; console.log(`  ✓ ${nombre}`); }
  else { fallidos++; console.log(`  ✗ ${nombre}${detalle ? ` — ${detalle}` : ""}`); }
}
function ip(n) { return { "x-forwarded-for": `10.12.${n}.5` }; }
async function api(n, metodo, ruta, cuerpo, extra = {}) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { ...ip(n), ...extra, ...(cuerpo !== undefined ? { "content-type": "application/json" } : {}) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    redirect: "manual",
  });
  let json = null;
  try { json = await r.json(); } catch {}
  return { status: r.status, json, headers: r.headers };
}

for (const s of ["", "-wal", "-shm"]) { const f = rutaDB + s; if (fs.existsSync(f)) fs.unlinkSync(f); }

const servidor = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PUERTO)], {
  cwd: raiz,
  env: { ...process.env, PORT: String(PUERTO), DB_PATH: DB, ADMIN_USER: ADMIN, ADMIN_PASSWORD: PASSWORD, NODE_ENV: "production", CRON_SECRET: "legends-cron-secret" },
  stdio: ["ignore", "pipe", "pipe"],
});
let salida = "";
servidor.stdout.on("data", (d) => (salida += d));
servidor.stderr.on("data", (d) => (salida += d));
function terminar(codigo) { try { servidor.kill("SIGTERM"); } catch {} setTimeout(() => process.exit(codigo), 400); }

async function esperarServidor() {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(BASE + "/"); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function fechaFutura(dias = 2) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

async function primerSlot(fecha, servicioId = 1, barberoId = 1, evitados = []) {
  const r = await api(90, "GET", `/api/disponibilidad?fecha=${fecha}&servicioId=${servicioId}&barberoId=${barberoId}`);
  const slots = r.json?.slots || [];
  return slots.find((s) => !evitados.includes(s)) || null;
}

/** Busca una fecha laborable con horarios reales, sin depender del día de la semana. */
async function fechaConSlot(dias = 2, servicioId = 1, barberoId = 1, evitados = []) {
  for (let d = dias; d < dias + 14; d++) {
    const fecha = fechaFutura(d);
    const slot = await primerSlot(fecha, servicioId, barberoId, evitados);
    if (slot) return { fecha, slot };
  }
  return { fecha: fechaFutura(dias), slot: null };
}

async function main() {
  if (!(await esperarServidor())) throw new Error("El servidor no arrancó: " + salida);
  console.log("\nLEGENDS BARBERSHOP — Pruebas E2E\n");

  const home = await fetch(BASE + "/");
  const html = await home.text();
  ok("1. Página pública con identidad Legends", html.includes("LEGENDS") || html.includes("Legends"));

  const { fecha: fecha1, slot: slot1 } = await fechaConSlot(2);
  const servicios = await api(1, "GET", `/api/disponibilidad?fecha=${fecha1}&servicioId=1&barberoId=1`);
  ok("2. Disponibilidad devuelve horarios reales", Array.isArray(servicios.json?.slots) && servicios.json.slots.length > 0, JSON.stringify(servicios.json).slice(0, 200));

  const body = {
    servicioId: 1, barberoId: 1, fecha: fecha1, hora: slot1 || "10:00",
    nombre: "Cliente Prueba", telefono: "987654321", consentimiento: true, trampa: "",
  };
  const r1 = await api(2, "POST", "/api/reservas", body);
  ok("3. Cliente crea reserva", r1.status === 201 && r1.json?.ok, JSON.stringify(r1.json));
  const codigo = r1.json?.codigo;
  ok("4. Reserva nace pendiente de confirmación del cliente", r1.json?.estado === "pendiente_cliente");
  ok("5. Token de confirmación devuelto", typeof r1.json?.confirmUrl === "string");
  const confirmUrl = r1.json?.confirmUrl || "";
  const token = new URL(confirmUrl, BASE).searchParams.get("token") || "";

  const rConf = await api(3, "GET", "/api/reservas/confirmar?token=" + token);
  ok("6. Cliente confirma su cita", rConf.status === 303, String(rConf.status));

  const login = await api(4, "POST", "/api/admin/login", { usuario: ADMIN, password: PASSWORD }, { origin: BASE });
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  ok("7. Administrador inicia sesión", login.status === 200 && cookie.length > 0, JSON.stringify(login.json));
  const auth = { cookie, origin: BASE };

  const citas = (await api(5, "GET", "/api/admin/citas?desde=2020-01-01T00:00&hasta=2030-01-01T00:00", undefined, auth)).json;
  const c = citas?.citas?.find((x) => x.codigo === codigo);
  ok("8. Reserva visible en panel admin", Boolean(c));
  if (c) {
    const patch = await api(6, "PATCH", `/api/admin/citas/${c.id}`, { estado: "rechazada" }, auth);
    ok("9. Admin rechaza reserva", patch.status === 200, JSON.stringify(patch.json));
    const slotLibre = await primerSlot(fecha1, 1, 1, [slot1]);
    const liberar = await api(7, "POST", "/api/reservas", { ...body, hora: slotLibre || "10:50" });
    ok("10. Horario rechazado se libera", liberar.status === 201, JSON.stringify(liberar.json));
  }

  const expNombre = "Expira Prueba";
  const { fecha: fechaExp, slot: slotExp } = await fechaConSlot(3);
  const exp = await api(8, "POST", "/api/reservas", { ...body, fecha: fechaExp, hora: slotExp || "10:00", nombre: expNombre, telefono: "987654322" });
  ok("11. Solicitud pendiente creada para expiración", exp.status === 201);

  // Backdate the booking so the server-side expiration job must release it.
  const { DatabaseSync } = await import("node:sqlite");
  const dbExp = new DatabaseSync(rutaDB);
  dbExp.exec("PRAGMA busy_timeout = 5000;");
  dbExp.prepare("UPDATE citas SET creado_iso = datetime('now', '-30 minutes') WHERE codigo = ?").run(exp.json?.codigo || "");
  dbExp.close();
  const cron = await api(9, "GET", "/api/cron/expirar", undefined, { authorization: "Bearer legends-cron-secret" });
  ok("11b. Expiración en servidor ejecutada", cron.status === 200 && cron.json?.expiradas >= 1, JSON.stringify(cron.json));
  const trasExp = await api(91, "GET", `/api/disponibilidad?fecha=${fechaExp}&servicioId=1&barberoId=1`);
  ok("11c. Horario expirado vuelve a estar disponible", (trasExp.json?.slots || []).includes(slotExp), `slot=${slotExp}`);
  const patchAjustes = await api(9, "PUT", "/api/admin/ajustes", {
    antelacionMinHoras: 0, diasReservables: 30, intervaloMin: 50, confirmationWindowMin: 1,
    holdMinutes: 1, gracePeriodMin: 10, reminderHoursBefore: 2, whatsappNumber: "51958357436",
    address: "Calle Bolívar #235", addressReference: "Frente a la Catedral de la Plaza de Armas",
    city: "Ica", country: "PE", mapsUrl: "", logoUrl: "", noShowRestrictionCount: 3,
    horario: { 0: { activo: false, desde: "10:00", hasta: "21:00", descansos: [] }, 1: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, 2: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, 3: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, 4: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, 5: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] }, 6: { activo: true, desde: "10:00", hasta: "21:00", descansos: [] } },
  }, auth);
  ok("12. Configuración anti-falsa se guarda", patchAjustes.status === 200, JSON.stringify(patchAjustes.json));

  const { fecha: fechaCarrera, slot: slotCarrera } = await fechaConSlot(4);
  const carrera = await Promise.all(
    Array.from({ length: 6 }, (_, i) => api(20 + i, "POST", "/api/reservas", { ...body, fecha: fechaCarrera, hora: slotCarrera || "10:00", nombre: `Carrera ${i}`, telefono: `90000000${i}` })),
  );
  const aceptadas = carrera.filter((r) => r.status === 201);
  const estadosCarrera = carrera.map((r) => `${r.status}:${r.json?.error || "ok"}`).join(", ");
  ok("13. Dos clientes simultáneos: solo uno ocupa el horario", aceptadas.length === 1, `aceptadas=${aceptadas.length} (${estadosCarrera})`);
  const rechazadas = carrera.filter((r) => r.status === 409);
  ok("14. Perdedor recibe 409 con alternativas", rechazadas.length > 0 && Array.isArray(rechazadas[0].json?.alternativas), JSON.stringify(rechazadas[0]?.json || estadosCarrera));

  const { fecha: fechaLarga, slot: slotLarga } = await fechaConSlot(5, 3);
  const larga = await api(30, "POST", "/api/reservas", { ...body, servicioId: 3, fecha: fechaLarga, hora: slotLarga || "10:00" });
  ok("15. Servicio con duración distinta respeta su fin", larga.status === 201 && larga.json?.cita?.duracion_min === 80, JSON.stringify(larga.json));

  const barberoNuevo = await api(31, "POST", "/api/admin/barberos", { nombre: "Sexto Barbero", especialidad: "Demo", descripcion: "", foto: "", horario_json: null, activo: true, orden: 99 }, auth);
  ok("16. Se puede agregar un sexto barbero desde admin", barberoNuevo.status === 201 || barberoNuevo.status === 200, JSON.stringify(barberoNuevo.json));

  // Reprogramación y cancelación
  if (aceptadas[0]?.json?.codigo) {
    const todas = (await api(41, "GET", "/api/admin/citas?desde=2020-01-01T00:00&hasta=2030-01-01T00:00", undefined, auth)).json;
    const citaMover = todas?.citas?.find((x) => x.codigo === aceptadas[0].json.codigo);
    if (citaMover) {
      const slotNuevo = await primerSlot(fechaCarrera, 1, 1, [slotCarrera]);
      const mv = await api(42, "PATCH", `/api/admin/citas/${citaMover.id}`, { inicioISO: `${fechaCarrera}T${slotNuevo || "10:50"}` }, auth);
      ok("19. Reprogramación desde panel", mv.status === 200, JSON.stringify(mv.json));
      const cn = await api(43, "PATCH", `/api/admin/citas/${citaMover.id}`, { estado: "cancelada" }, auth);
      ok("20. Cancelación desde panel", cn.status === 200, JSON.stringify(cn.json));
    }
  }

  // Bloqueo administrativo: el horario deja de ofrecerse
  const { fecha: fechaBloqueo, slot: slotBloqueo } = await fechaConSlot(6);
  if (slotBloqueo) {
    const [bh, bm] = slotBloqueo.split(":").map(Number);
    const finMin = bh * 60 + bm + 50;
    const horaFin = `${String(Math.floor(finMin / 60)).padStart(2, "0")}:${String(finMin % 60).padStart(2, "0")}`;
    const bloq = await api(44, "POST", "/api/admin/bloqueos", { barberoId: 1, fecha: fechaBloqueo, desde: slotBloqueo, hasta: horaFin, motivo: "Prueba E2E" }, auth);
    ok("21. Bloqueo administrativo se registra", bloq.status === 201, JSON.stringify(bloq.json));
    const dispBloq = await api(45, "GET", `/api/disponibilidad?fecha=${fechaBloqueo}&servicioId=1&barberoId=1`);
    ok("22. Horario bloqueado no se ofrece", !(dispBloq.json?.slots || []).includes(slotBloqueo), `slot=${slotBloqueo}`);
  }

  // Cualquier barbero disponible → asignación segura automática
  const { fecha: fechaAny, slot: slotAny } = await fechaConSlot(7);
  const any = await api(46, "POST", "/api/reservas", { ...body, barberoId: null, fecha: fechaAny, hora: slotAny || "10:00", nombre: "Cliente Any", telefono: "911111111" });
  ok("23. Cualquier barbero asigna automáticamente", any.status === 201 && Boolean(any.json?.cita?.barbero), JSON.stringify(any.json).slice(0, 200));

  // Día libre de un barbero → sin horarios
  const { fecha: fechaLibre } = await fechaConSlot(8);
  const diaLibre = await api(47, "POST", "/api/admin/dias", { fecha: fechaLibre, barberoId: 1, motivo: "Prueba E2E" }, auth);
  ok("24. Día libre se registra", diaLibre.status === 201, JSON.stringify(diaLibre.json));
  const dispLibre = await api(48, "GET", `/api/disponibilidad?fecha=${fechaLibre}&servicioId=1&barberoId=1`);
  ok("25. Barbero con día libre no ofrece horarios", (dispLibre.json?.slots || []).length === 0, JSON.stringify(dispLibre.json).slice(0, 150));

  const sinAuth = await api(40, "GET", "/api/admin/clientes");
  ok("17. Acceso no autorizado al panel bloqueado", sinAuth.status === 401 || sinAuth.status === 403, String(sinAuth.status));

  const movil = await fetch(BASE + "/", { headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" } });
  ok("18. Respuesta móvil", movil.ok && (await movil.text()).includes("viewport"));

  console.log(`\nResultado: ${pasados} pasadas, ${fallidos} fallidas\n`);
  terminar(fallidos ? 1 : 0);
}

main().catch((e) => { console.error(e); terminar(1); });
