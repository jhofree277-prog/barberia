# LEGENDS BARBERSHOP — Sistema web de reservas

Sistema web profesional de reservas para Legends Barbershop (Ica, Perú): página pública premium, panel del cliente, panel administrativo, confirmación anti-reservas falsas por WhatsApp y PWA. **Es una aplicación web; no es una app Android nativa.**

## Datos reales extraídos de las referencias adjuntas

- Dirección: **Calle Bolívar #235**.
- Referencia: **Frente a la Catedral de la Plaza de Armas**, Ica.
- WhatsApp oficial: **+51 958 357 436**.

El logotipo original de Legends **no estaba incluido** en las capturas (solo stories de Instagram). Por eso los cinco avatares de demostración llevan un polo negro con un parche blanco en el pecho. El administrador puede subir el logo real desde Ajustes (`logoUrl`) y las fotografías reales desde Barberos.

## Stack

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4.
- Modo local: SQLite embebido (`node:sqlite`), sin dependencias nativas.
- Producción: Supabase/PostgreSQL + Auth + Storage, siguiendo `supabase/migrations/0001_init.sql` (RLS, `EXCLUDE USING gist`, RPC atómicas).
- Despliegue: Vercel. PWA instalable (manifest + service worker + iconos).

No se añadieron ORM ni librerías de UI innecesarias.

## Requisitos

- Node.js 24+ (por `node:sqlite`).

## Arranque local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.

El administrador es `admin`. En una instalación nueva la contraseña por defecto es `legends-admin` (solo desarrollo); en la base local de demostración creada antes del rebrand la contraseña vigente es `ibt-admin`. Definí `ADMIN_PASSWORD` antes de publicar y cambiá la contraseña desde Ajustes → Perfil.

## Scripts

| Comando | Uso |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Servir el build |
| `npm run test:legends` | 27 comprobaciones E2E contra APIs reales (base desechable) |
| `npm run db:reset` | Borrar la base local |
| `npm run icons` | Regenerar iconos PWA |

## Flujo de reserva (anti-reservas falsas)

1. El cliente elige servicio, barbero (o cualquiera), fecha y hora.
2. Envía sus datos. La API calcula el fin según la duración real del servicio.
3. Se crea la reserva como **`pendiente_cliente`** y se generan tokens opacos (hash SHA-256 en BD).
4. Se preparan enlaces `wa.me` prellenados: notificación al WhatsApp del negocio y confirmación para el cliente.
5. El cliente confirma en un plazo configurable (15 min por defecto) → **`confirmada`**.
6. Si no confirma, un job del servidor marca **`expirada`** y libera el horario.
7. El administrador ve todos los estados y puede confirmar, rechazar, reprogramar, cancelar, marcar atendida o cliente ausente.

**No se afirma que se enviaron mensajes automáticos** mientras no existan credenciales reales de WhatsApp Cloud API: solo se generan enlaces manuales y se registran en `notificaciones`.

## Prevención de reservas duplicadas

- Servidor: `BEGIN IMMEDIATE` (SQLite) / `SELECT … FOR UPDATE` (Postgres) + verificación de solapes considerando duración completa, descansos, días libres, bloqueos y horarios.
- Base de datos: índice único parcial (SQLite) / `EXCLUDE USING gist (barbero_id WITH =, tstzrange(...) WITH &&)` (Postgres).
- Ante un conflicto se responde HTTP 409 con `alternativas` ordenadas por cercanía; la UI permite elegir otra hora sin reiniciar.
- La opción "cualquier barbero" asigna de forma segura dentro de la misma transacción.

## Configuración desde el panel

- WhatsApp oficial, ventana de confirmación, tolerancia de llegada, anticipación de recordatorios, intervalo de turnos, retención, dirección, mapa, logo y límite de inasistencias.
- Horarios globales y por barbero, descansos, días libres, vacaciones y bloqueos.
- Servicios (nombre, precio, duración, imagen, activo) y barberos (nombre, foto, activo, horario).

## Variables de entorno

Ver `.env.example`. Las credenciales de WhatsApp y Supabase **nunca** se exponen al navegador.

Para habilitar envíos reales hace falta:

- Meta for Developers → WhatsApp → API Configuration: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`.
- Supabase: proyecto, ejecutar `supabase/migrations/0001_init.sql`, crear usuario admin en Auth y cargar las variables.

## Pruebas

```bash
npm run build
npm run test:legends
```

La suite levanta `next start` con `data/test-legends.db` y verifica 27 comprobaciones que cubren los 16 escenarios obligatorios (reserva, confirmación, rechazo, expiración, liberación, carreras simultáneas, duraciones, descansos, bloqueos, cualquier barbero, sexto barbero, foto, reprogramación, cancelación, acceso no autorizado y móvil). **Resultado del build final: 27 pasadas, 0 fallidas.**

## Estado y limitaciones

Ver `docs/FASE-1-PLANIFICACION.md` y `docs/FASE-2-A-9-ESTADO.md`.

- El logo original y las fotos reales de los barberos deben subirse desde el panel.
- Los precios son de demostración y están marcados como tal.
- Sin credenciales de Supabase/WhatsApp la app corre en modo local y no simula envíos ni conexiones.
