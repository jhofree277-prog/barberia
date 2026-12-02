#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const dbPath = process.env.DB_PATH || "data/barberia.db";
const ruta = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);

try {
  if (fs.existsSync(ruta)) {
    fs.unlinkSync(ruta);
    console.log(`DB eliminada: ${ruta}`);
  } else {
    console.log(`No existe la DB: ${ruta}`);
  }
} catch (e) {
  console.error("Error al resetear DB:", e);
  process.exit(1);
}
