import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { exigirAdmin } from "@/server/proteccion-admin";

/**
 * Admin image upload. Files are written to local storage in dev mode and are
 * ready to be swapped for Supabase Storage by replacing the write step.
 * Validates MIME type and size; never trusts the client filename.
 */
const PERMITIDOS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const guardia = await exigirAdmin(request);
  if ("rechazo" in guardia) return guardia.rechazo;

  let formData: FormData;
  try { formData = await request.formData(); } catch { return NextResponse.json({ ok: false, error: "Formulario no válido." }, { status: 400 }); }
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File)) return NextResponse.json({ ok: false, error: "Falta el archivo." }, { status: 400 });

  const extension = PERMITIDOS[archivo.type];
  if (!extension) return NextResponse.json({ ok: false, error: "Solo se permiten JPG, PNG, WebP o SVG." }, { status: 400 });
  if (archivo.size > MAX_BYTES) return NextResponse.json({ ok: false, error: "La imagen supera 5 MB." }, { status: 400 });

  const nombre = `${randomUUID()}.${extension}`;
  const directorio = path.join(process.cwd(), "public", "media", "uploads");
  await fs.mkdir(directorio, { recursive: true });
  await fs.writeFile(path.join(directorio, nombre), Buffer.from(await archivo.arrayBuffer()));

  return NextResponse.json({ ok: true, url: `/media/uploads/${nombre}` }, { status: 201 });
}
