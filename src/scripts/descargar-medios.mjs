/**
 * Descarga y optimiza los medios del sitio:
 *  - Fotos de Unsplash → public/media/<slug>-{800,1600}.webp
 *  - Tipografías (Google Fonts, woff2, subset latin) → public/fonts/
 *  - Escribe public/media/CREDITOS.md con autoría y licencia.
 * Uso: node scripts/descargar-medios.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const MEDIA = path.join(ROOT, "public", "media");
const FONTS = path.join(ROOT, "public", "fonts");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

/** @type {{ id: string, slug: string, autor: string, pagina: string, alt: string }[]} */
const FOTOS = [
  { id: "photo-1599351431202-1e0f0137899a", slug: "hero-navaja", autor: "agustinfernandez", pagina: "https://unsplash.com/es/fotos/barbero-recortando-el-pelo-con-una-navaja-recta-1Pmp9uxK8X8", alt: "Barbero perfilando el corte con navaja recta" },
  { id: "photo-1517832606299-7ae9b720a186", slug: "filosofia-barba", autor: "onatecan", pagina: "https://unsplash.com/es/fotos/fotografia-en-escala-de-grises-de-una-persona-que-sostiene-una-tijera-recortando-la-barba-del-hombre-fE42nRlBcG8", alt: "Recorte de barba con tijera, fotografía en blanco y negro" },
  { id: "photo-1630827020718-3433092696e7", slug: "corte-01", autor: "shamstopu", pagina: "https://unsplash.com/es/fotos/hombre-con-barba-y-pelo-oscuro-S3GxGKyGPWM", alt: "Perfil de corte con barba trabajada" },
  { id: "photo-1568339434343-2a640a1a9946", slug: "corte-02", autor: "ammy_1", pagina: "https://unsplash.com/es/fotos/cabeza-de-hombre-wE-GAKR9WaY", alt: "Degradado fade visto de espaldas" },
  { id: "photo-1629189784191-9afdcbcb0398", slug: "corte-03", autor: "shamstopu", pagina: "https://unsplash.com/es/fotos/hombre-en-topless-con-barba-negra-zAsMbiVW5-M", alt: "Barba negra de trazo limpio" },
  { id: "photo-1599834562135-b6fc90e642ca", slug: "corte-04", autor: "stephanlouis", pagina: "https://unsplash.com/es/fotos/hombre-en-chaqueta-negra-con-cremallera-L3s5QySz5UM", alt: "Retrato editorial con corte limpio" },
  { id: "photo-1562004760-aceed7bb0fe3", slug: "corte-05", autor: "ivelisseskelly", pagina: "https://unsplash.com/es/fotos/hombre-con-camisa-negra-de-manga-larga-abotonada-g5A9gO59ERU", alt: "Retrato con camisa negra y corte estructurado" },
  { id: "photo-1578390432942-d323db577792", slug: "corte-06", autor: "megbagshaw", pagina: "https://unsplash.com/es/fotos/una-foto-en-blanco-y-negro-de-un-joven-YmaaUNbHHtw", alt: "Retrato en blanco y negro de un joven" },
  { id: "photo-1512864084360-7c0c4d0a0845", slug: "corte-07", autor: "chrisknight", pagina: "https://unsplash.com/es/fotos/recorte-de-pelo-de-hombre-cabello-de-hombre--ucnC7PMDqE", alt: "Detalle de corte masculino en progreso" },
  { id: "photo-1657105052497-f996284ffff8", slug: "corte-08", autor: "modelyano", pagina: "https://unsplash.com/es/fotos/barbero-recortando-el-pelo-con-tijeras-para-adelgazar-DrG4V5skbMY", alt: "Barbero trabajando con tijera de adelgazar" },
  { id: "photo-1635273051937-a0ddef9573b6", slug: "corte-09", autor: "salaheregouane", pagina: "https://unsplash.com/es/fotos/un-hombre-cortandose-el-pelo-por-un-barbero-8HkPnJhC5Ic", alt: "Corte de pelo en la silla del barbero" },
  { id: "photo-1647140655214-e4a2d914971f", slug: "barbero-01", autor: "natejohnston", pagina: "https://unsplash.com/es/fotos/un-hombre-cortando-el-cabello-de-otro-hombre-con-un-par-de-tijeras-tgPrIYnW3g4", alt: "Barbero cortando con tijera y peine" },
  { id: "photo-1567894340315-735d7c361db0", slug: "barbero-02", autor: "obionyeador", pagina: "https://unsplash.com/es/fotos/hombre-cortando-el-pelo-hombre--sRVfY0f2d8", alt: "Barbero en pleno trabajo de corte" },
  { id: "photo-1783908688260-0c47404926f3", slug: "barbero-03", autor: "petervimalis", pagina: "https://unsplash.com/es/fotos/un-barbero-con-guantes-negros-cortando-el-pelo-a-un-hombre-CMt1rgM5Y0I", alt: "Barbero con guantes negros usando la máquina" },
  { id: "photo-1536520002442-39764a41e987", slug: "local-01", autor: "ninjason", pagina: "https://unsplash.com/es/fotos/interior-del-salon-con-lamparas-colgantes-encendidas-2seUdPQNy_I", alt: "Interior del local con lámparas encendidas" },
  { id: "photo-1585747860715-2ba37e788b70", slug: "local-02", autor: "onatecan", pagina: "https://unsplash.com/es/fotos/silla-de-barbero-de-cuero-negro-cerca-de-la-pared-de-ladrillo-marron-EW_rqoSdDes", alt: "Estación de trabajo junto a la pared de ladrillo" },
  { id: "photo-1621605815971-fbc98d665033", slug: "detalle-herramientas", autor: "andreadonato", pagina: "https://unsplash.com/es/fotos/tijeras-y-herramientas-de-aseo-MNu0n-3BIKs", alt: "Tijeras, peine y herramientas sobre pizarra" },
  { id: "photo-1596362601603-b74f6ef166e4", slug: "detalle-tijeras", autor: "andreadonato", pagina: "https://unsplash.com/es/fotos/tijeras-y-peine-de-acero-inoxidable-WbEibGKHBMY", alt: "Tijeras y peine de acero inoxidable" },
];

const WIDTHS = [800, 1600];

async function descargar(url, { binary = true, headers = {} } = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, ...headers } });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url.slice(0, 90)}`);
  return binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
}

async function main() {
  await mkdir(MEDIA, { recursive: true });
  await mkdir(FONTS, { recursive: true });

  // --- Fotos ---
  const exitosos = [];
  const fallos = [];
  for (const foto of FOTOS) {
    for (const w of WIDTHS) {
      const nombre = `${foto.slug}-${w}.webp`;
      try {
        const buf = await descargar(
          `https://images.unsplash.com/${foto.id}?fm=webp&q=72&fit=max&w=${w}`,
        );
        await writeFile(path.join(MEDIA, nombre), buf);
        exitosos.push(`${nombre} (${(buf.length / 1024).toFixed(0)} KB)`);
      } catch (e) {
        fallos.push(`${nombre}: ${e.message}`);
      }
    }
  }

  // --- Tipografías (solo bloque "latin") ---
  const fuentes = [
    { css: "https://fonts.googleapis.com/css2?family=Anton&display=swap", prefijo: "anton" },
    { css: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap", prefijo: "inter" },
  ];
  const fuentesDescargadas = [];
  for (const fuente of fuentes) {
    try {
      const css = await descargar(fuente.css, { binary: false, headers: { accept: "text/css" } });
      const bloques = css.match(/@font-face\s*{[^}]+}/g) || [];
      for (const bloque of bloques) {
        if (!/unicode-range:[^;]*U\+0000-00FF/.test(bloque)) continue; // solo subset latin
        const peso = (bloque.match(/font-weight:\s*(\d+)/) || [])[1] || "400";
        const url = (bloque.match(/url\((https:[^)]+\.woff2)\)/) || [])[1];
        if (!url) continue;
        const nombre = `${fuente.prefijo}-${peso}.woff2`;
        const buf = await descargar(url);
        await writeFile(path.join(FONTS, nombre), buf);
        fuentesDescargadas.push(`${nombre} (${(buf.length / 1024).toFixed(0)} KB)`);
      }
    } catch (e) {
      fallos.push(`fuente ${fuente.prefijo}: ${e.message}`);
    }
  }

  // --- Créditos ---
  const creditos = [
    "# Créditos de medios",
    "",
    "## Fotografía",
    "",
    "Todas las fotos proceden de **Unsplash** bajo la [Licencia de Unsplash](https://unsplash.com/license)",
    "(uso libre, incluido uso comercial, sin necesidad de permiso; se acredita al autor).",
    "Se han descargado y optimizado localmente (WebP, 800 y 1600 px de ancho).",
    "",
    "| Archivo | Autor (Unsplash) | Página de la foto |",
    "| --- | --- | --- |",
    ...FOTOS.map(
      (f) => `| \`${f.slug}-{800,1600}.webp\` | [@${f.autor}](https://unsplash.com/@${f.autor}) | [foto](${f.pagina}) |`,
    ),
    "",
    "## Tipografías",
    "",
    "- **Anton** y **Inter** — SIL Open Font License 1.1 (Google Fonts), descargadas y servidas localmente desde `public/fonts`.",
    "",
    "> Si reemplazas estas imágenes por fotos propias del negocio, actualiza este archivo.",
    "",
  ].join("\n");
  await writeFile(path.join(MEDIA, "CREDITOS.md"), creditos, "utf8");

  console.log(`Fotos descargadas: ${exitosos.length}/${FOTOS.length * WIDTHS.length}`);
  console.log(`Tipografías: ${fuentesDescargadas.join(", ") || "ninguna"}`);
  if (fallos.length) {
    console.log("FALLOS:");
    for (const f of fallos) console.log(" - " + f);
    process.exitCode = 1;
  }
}

main();
