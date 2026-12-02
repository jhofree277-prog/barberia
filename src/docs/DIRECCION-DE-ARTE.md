# Dirección de arte — LEGENDS BARBERSHOP

## Identidad

- **Nombre**: **LEGENDS BARBERSHOP** (Ica, Perú). Centralizado en `src/config/negocio.ts`.
- **Titular de portada**: el nombre en dos líneas: `LEGENDS` / `BARBERSHOP`, con el logotipo real del negocio cuando el administrador lo cargue desde Ajustes (hoy se reserva un parche blanco en los avatares; no se inventa un logotipo).
- **Lema**: *"Estilo que deja huella."*
- **Personalidad**: negro, blanco y dorado. Urbana, premium, masculina y minimalista. El oro es el acento; el contraste y la tipografía hacen el resto.
- **Dirección**: Calle Bolívar #235, frente a la Catedral de la Plaza de Armas, Ica.
- **WhatsApp**: +51 958 357 436.
- **Tono de voz**: cercano y peruano (tuteo, «soles»), nunca de folleto publicitario.

## Paleta (variables centralizadas en `src/app/globals.css` vía `@theme`)

| Token | Valor | Uso |
| --- | --- | --- |
| `--color-carbon` | `#080808` | Fondo base |
| `--color-carbon-2` | `#111110` | Bloques elevados |
| `--color-carbon-3` | `#1a1917` | Paneles, tarjetas |
| `--color-cemento` | `#a5a19a` | Texto secundario |
| `--color-cemento-2` | `#75716a` | Líneas, bordes, texto terciario |
| `--color-hueso` | `#f7f5f0` | Texto principal |
| `--color-hueso-2` | `#e8e5dd` | Alt de hueso |
| `--color-oro` | `#c8a45c` | Acento principal de marca |
| `--color-oro-claro` | `#e7cf94` | Acento hover / foco |
| `--color-oro-oscuro` | `#8c6d2f` | Acento contenido |
| `--color-ascua` | `#c8a45c` | Alias del oro (compatibilidad) |
| `--color-ascua-2` | `#e7cf94` | Alias del oro claro (compatibilidad) |

Regla: **negro, blanco roto y oro**. Sin degradados, brillos ni neón. El oro se usa
en dosis pequeñas (líneas, botón principal, marcadores de estado) y **todo lo que va
encima del acento se escribe en `text-carbon`**, no en `text-hueso`.

## Tipografía (descargada y servida localmente desde `public/fonts`)

- **Display**: **Anton** — condensada, contundente, cartel. Titulares grandes, tracking negativo, interlineado 0.9.
- Los *tokens* `--color-ascua` y `--color-ascua-2` son alias del oro por compatibilidad; los nombres canónicos son `--color-oro` y `--color-oro-claro`.
- **Texto**: **Inter** — sans moderna y limpia. 400/500/600.
- **Etiquetas**: Inter en mayúsculas, 0.72rem, tracking 0.2em, color cemento. Solo si codifican información real (`01 — SERVICIOS`, precios, horarios).

## Composición

- Grid editorial de 12 columnas, **bloques desalineados con intención**, imágenes a sangre por un lado, texto en columna estrecha al otro.
- Titulares enormes + espacio negativo; divisores de 1px `--color-cemento-2` al 30% de opacidad.
- Ninguna sección repite la composición de la anterior. Sin tarjetas idénticas en tres columnas, sin hero centrado con tres tarjetas debajo.
- Detalles de cartel urbano: numeración de sección, líneas técnicas, marquesina tipográfica horizontal, marcas de registro finas en esquinas.

## Movimiento

- GSAP + ScrollTrigger: revelado de titulares por líneas con máscara, image reveal con clip-path, parallax sutil (solo escritorio), marquesina continua, contadores solo con datos reales (no hay: no se usan).
- Respeta `prefers-reduced-motion`; si el JS falla, el contenido queda visible (los estilos base muestran todo; las clases animadas se añaden por script).

## Fotografía

- **Primero, material propio**: fotografías reales del local, retratos reales de
  cada barbero y el logotipo oficial, cargados por el administrador desde el panel
  (Ajustes y Barberos). El logotipo real aún no está incluido: no se inventa uno.
- Los cinco avatares ilustrados en `public/media/legends/avatars/barber-1.svg`…
  `barber-5.svg` son **provisionales**: rostros distintos, polos negros y un parche
  blanco en el pecho para el logotipo real. Se reemplazan desde el panel, sin tocar código.
- Las fotos de galería y filosofía son de **Unsplash** (licencia Unsplash, uso libre)
  y son **provisionales** hasta que el negocio tenga su propio reportaje.
- Formato WebP cuando aplique, `loading="lazy"`, `decoding="async"`, alt descriptivo. Autoría en `public/media/CREDITOS.md`.

## Arquitectura (resumen)

- Next.js (App Router) + TypeScript + Tailwind CSS v4 + GSAP + React Hook Form + Zod + Lucide.
- Base de datos **SQLite local** (`node:sqlite` incluido en Node 24, cero dependencias nativas) detrás de una capa de repositorios (`src/server/repos/*`) con SQL parametrizado, preparada para migrar a Postgres sin tocar la lógica de negocio.
- Reservas: precio y duración calculados **siempre en servidor**; prevención de solapes **atómica** con índice único parcial `(barber_id, start_at) WHERE status != 'cancelled'`.
- Panel admin: autenticación con hash scrypt, cookie de sesión HttpOnly + SameSite, límite de intentos, comprobación de Origin.
