import { spawn } from "node:child_process";
import fs from "node:fs";
const DB = "data/debug-confirm.db";
for (const s of ["", "-wal", "-shm"]) { const f = DB + s; if (fs.existsSync(f)) fs.unlinkSync(f); }
const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3007"], {
  cwd: process.cwd(), env: { ...process.env, DB_PATH: DB, PORT: "3007", NODE_ENV: "production", ADMIN_PASSWORD: "x" }, stdio: "ignore",
});
const base = "http://127.0.0.1:3007";
for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch {} await new Promise(r => setTimeout(r, 300)); }
const d = new Date(); d.setDate(d.getDate() + 2); const fecha = d.toISOString().slice(0, 10);
const disp = await (await fetch(`${base}/api/disponibilidad?fecha=${fecha}&servicioId=1&barberoId=1`)).json();
console.log("slots:", disp.slots?.slice(0, 3));
const r = await fetch(`${base}/api/reservas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ servicioId: 1, barberoId: 1, fecha, hora: disp.slots[0], nombre: "Debug User", telefono: "999888777", consentimiento: true }) });
const j = await r.json();
console.log("create:", r.status, JSON.stringify(j).slice(0, 400));
const token = new URL(j.confirmUrl, base).searchParams.get("token");
console.log("token:", token?.slice(0, 20), "len", token?.length);
const c = await fetch(`${base}/api/reservas/confirmar?token=${encodeURIComponent(token || "")}`, { redirect: "manual" });
console.log("confirm:", c.status, (await c.text()).slice(0, 400));
srv.kill("SIGTERM");
setTimeout(() => process.exit(0), 300);
