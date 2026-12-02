# Fase 1 — Planificación y arquitectura (Legends Barbershop)

## Decisión de stack

Se conserva **Next.js 15 App Router + TypeScript + Tailwind CSS v4**, y se migran datos y autenticación a:

- **Supabase / PostgreSQL** como única fuente de verdad.
- **Supabase Auth** para el panel administrativo.
- **Supabase Storage** para fotos de barberos, servicios y logo.
- **Vercel** como objetivo de despliegue.
- **PWA** (manifest + service worker) sin dependencias extra.

Justificación: es el stack solicitado; el código actual ya usa Next.js y tiene lógica de agenda probada que puede reutilizarse. No se añaden ORM ni librerías de UI innecesarias.

## Datos extraídos de las referencias adjuntas

- Nombre: **LEGENDS BARBERSHOP**.
- Dirección (visible en 3 de 4 stories): **Calle Bolívar #235**.
- Referencia: **Frente a la Catedral de la Plaza de Armas**.
- Ciudad: **Ica, Perú** (coincide con la referencia y la ficha pública; se marca como editable en Ajustes para no inventar districts).
- WhatsApp oficial (dado por el usuario): **+51 958 357 436**.

No se dispone del archivo original del logotipo. Las capturas son stories de Instagram y no permiten reconstruir el logo con fidelidad. Por decisión del usuario, los avatares provisionales llevan un **polo negro con un parche en blanco para el logo real**, que se sube desde el panel administrativo. Nunca se dibuja un logo falso.

## Modelo de datos (PostgreSQL / Supabase)

Tablas principales: `business_settings`, `profiles` (admin), `barbers`, `services`, `customers`, `bookings`, `booking_tokens`, `schedules`, `breaks`, `days_off`, `blocked_slots`, `notification_logs`, `audit_logs`, `webhook_events`.

### Estados de reserva

`pending_customer` → `confirmed` → `attended` / `no_show` / `cancelled` / `expired`; también `rejected` cuando el negocio rechaza la solicitud.

### Regla de oro: prevención de duplicados

1. La API calcula `inicio`/`fin` en servidor desde la duración guardada en BD.
2. Se usa una transacción con `SELECT … FOR UPDATE` sobre el barbero (o una fila única de candado global para `any_barber`).
3. Restricción de base de datos: `EXCLUDE USING gist` sobre `(barber_id, tstzrange(inicio, fin, '[)'))` con `estado` vigente (bloqueado, pendiente o confirmado).
4. `pgcrypto`/`gen_random_uuid()` y tokens de confirma­ción con hash SHA-256; nunca tokens en claro en BD.
5. Intentos simultáneos: el segundo recibe 409 + alternativas ordenadas por cercanía.

### Retención y expiración

- `pending_customer` expira automáticamente por un cron de Supabase (Edge Function o PG cron) que marca `expired` y libera el rango.
- Configurable en `business_settings`: `confirmation_window_min` (15), `grace_period_min` (10), `reminder_hours_before` (2), `slot_interval_min` (50), `hold_minutes`.

## Seguridad

- Supabase Auth solo para roles `admin`/`barber`; los clientes son anónimos y solo pueden ver su propia reserva mediante un token opaco enviado por enlace (hash en BD).
- RLS en todas las tablas: acceso público solo a servicios/barberos activos y a creación controlada vía RPC `create_booking`; el resto requiere `auth.role()`.
- Secretos del servidor (WhatsApp Cloud API) nunca se exponen al navegador.
- Origin check, rate limiting, validación Zod en cada endpoint, audit logs.

## Integración WhatsApp

Arquitectura preparada para **WhatsApp Business Cloud API**:

- Variable de entorno `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.
- Falta: credenciales reales de Meta y número de teléfono verificado.
- Sin credenciales: no se simula envío; se generan enlaces `wa.me` prellenados para acciones manuales y se registran los intentos como `manual_link` en `notification_logs`.
- Webhook `/api/webhooks/whatsapp` verifica firma HMAC SHA-256 y procesa respuestas válidas.

## Fases de ejecución

1. ✅ Planificación y arquitectura (este documento).
2. Identidad visual y diseño (rebrand, fuentes, paleta, avatares SVG).
3. Panel del cliente (pública + reserva + estado por token).
4. Panel administrativo (dashboard, agenda, barberos, servicios, clientes, ajustes).
5. Base de datos y seguridad (migración SQL + RLS + RPC).
6. Sistema de reservas y duplicados (RPC atómica + alternativas).
7. WhatsApp y notificaciones (Cloud API + webhook + expiración).
8. Pruebas (16 casos obligatorios) y corrección.
9. Despliegue (PWA, env, Vercel).

## Estado actual

- FASE 1 completada.
- FASE 2 en curso.
