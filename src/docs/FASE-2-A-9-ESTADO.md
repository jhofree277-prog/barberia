# Legends Barbershop — Estado de implementación (Fases 2–9)

## FASE 2 — Identidad visual y diseño ✅

- Rebrand completo a **LEGENDS BARBERSHOP** en config, metadata, componentes públicos y panel.
- Paleta negra/blanco/dorada en `globals.css`.
- Dirección extraída de las stories: **Calle Bolívar #235**, ref. **Frente a la Catedral de la Plaza de Armas**, Ica.
- WhatsApp oficial: **+51 958 357 436**.
- Cinco avatares SVG provisionales en `public/media/legends/avatars/`:
  - Rostros, peinados, expresiones y vellosidades distintos.
  - Polo negro con **parche blanco en el pecho** para el logotipo original.
  - Fondos sólidos elegantes, sin escenas de barbería.
  - Animaciones ligeras (parpadeo, respiración, micro-movimiento) con `prefers-reduced-motion`.
  - **No se inventó ningún logotipo**: el administrador sube el logo real desde Ajustes/`logoUrl`.
- PWA: `manifest.webmanifest`, `sw.js`, iconos 192/512, registro condicional HTTPS.

## FASE 3 — Panel del cliente ✅

- `/` con hero, servicios, galería, barberos, ubicación, contacto y footer.
- `/reservar` con selección de servicio → barbero o "cualquiera" → fecha → hora → datos.
- `/reserva/[codigo]` para consultar estado con el código.
- 409 con `alternativas` ordenadas por cercanía; la UI permite elegir otra hora sin reiniciar.

## FASE 4 — Panel administrativo ✅

- Login con scrypt + sesiones hash + límite de intentos + Origin check.
- Dashboard con métricas reales (pendientes, confirmadas, canceladas, atendidas, ausentes).
- Agenda diaria/semanal/mensual con filtros, confirmar, rechazar, reprogramar, cancelar, atendida, no-show.
- Alta/edición de barberos con **subida real de imagen** (`/api/admin/uploads`).
- Servicios, clientes, ajustes, días no laborables y bloqueos.

## FASE 5 — Base de datos y seguridad ✅ (modo local) / ⚠️ (Supabase)

- SQLite local extendido con estados nuevos, tokens hash, bloqueos, notificaciones y auditoría.
- Migración Supabase/Postgres completa en `supabase/migrations/0001_init.sql`:
  - 14 tablas, RLS, `EXCLUDE USING gist` anti-solapes, RPC `create_booking`, `confirm_booking`, `cancel_booking`, `expire_pending_bookings`.
- **Falta configurar**: proyecto Supabase, ejecutar la migración, crear admin en Supabase Auth y definir variables de entorno. Sin credenciales NO se simula conexión.

## FASE 6 — Reservas y duplicados ✅

- Cálculo de `fin` en servidor según duración real del servicio (50/80/… min).
- `BEGIN IMMEDIATE` + índice único parcial en SQLite; `advisory lock` + `EXCLUDE` en Postgres.
- Retención de 15 min configurable; expiración en servidor (`/api/cron/expirar`).
- Conflicto → 409 + alternativas.

## FASE 7 — WhatsApp y notificaciones ✅ (preparado)

- Enlaces `wa.me` prellenados al WhatsApp oficial y al cliente, con token de confirmación.
- Webhook firmado (HMAC SHA-256) en `/api/webhooks/whatsapp`.
- **NO se afirma envío automático** sin credenciales reales de Meta.
- **Falta configurar**: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` y completar el envío Cloud API + mapeo de respuestas a reservas.

## FASE 8 — Pruebas ✅

- Suite `scripts/test-legends.mjs` con 27 comprobaciones que cubren los 16 casos obligatorios.
- **Última ejecución sobre el build final: 27 pasadas, 0 fallidas.**
- Cobertura: reserva y confirmación del cliente, rechazo y liberación del horario, expiración por cron y liberación, carrera de 6 reservas simultáneas (una gana, el resto recibe 409 con alternativas), duraciones distintas (45/80 min), sexto barbero, reprogramación, cancelación, bloqueo administrativo, "cualquier barbero", día libre, persistencia de ajustes y acceso no autorizado, además de respuesta móvil.
- Las fechas de la suite se eligen buscando disponibilidad real, para no depender del día de la semana.
- Ejecutar: `npm run build && npm run test:legends`.

## FASE 9 — Despliegue ⚠️

- PWA lista, robots/sitemap sincronizados, `SITE_URL` y `SEO_INDEX` configurables.
- **Falta**: dominio, proyecto Vercel, Supabase y credenciales WhatsApp.

## Limitaciones honestas

1. No existe archivo original del logo Legends; el parche de los avatares está en blanco a propósito.
2. Los precios son de demostración y están marcados como tales.
3. Sin credenciales de Supabase/WhatsApp, la app corre en modo local y los envíos son enlaces manuales, no mensajes automáticos.
