-- =============================================================================
-- 0001_init.sql — Legends Barbershop (Supabase / PostgreSQL)
-- =============================================================================
-- Initial schema, row level security and security-definer RPCs for the
-- public booking flow and admin management.
--
-- IMPORTANT — WhatsApp / notifications:
--   This migration only stores notification intent in `notification_logs`.
--   It does NOT send messages and it does NOT contain any credentials.
--   Sending must be implemented server-side against the real WhatsApp Cloud
--   API using credentials (PHONE_NUMBER_ID, WHATSAPP_TOKEN, VERIFY_TOKEN,
--   business account id) stored in Supabase Vault / server secrets.
--   Never simulate, fake or log a "sent" status without a real API response:
--   record the actual provider response / message id in `notification_logs`
--   and surface real delivery errors in `notification_logs.error`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extensions
-- -----------------------------------------------------------------------------
create extension if not exists pgcrypto;    -- gen_random_uuid(), digest()
create extension if not exists btree_gist;  -- needed for uuid WITH = in GiST exclusion constraints

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

-- Single-row configuration table (id is forced to 1).
create table if not exists public.business_settings (
  id                          int primary key default 1 check (id = 1),
  whatsapp_number             text not null default '51958357436',
  confirmation_window_min     int  not null default 15,
  grace_period_min            int  not null default 10,
  reminder_hours_before       int  not null default 2,
  slot_interval_min           int  not null default 50,
  hold_minutes                int  not null default 15,
  address                     text not null default 'Calle Bolívar #235',
  address_reference           text not null default 'Frente a la Catedral de la Plaza de Armas',
  city                        text not null default 'Ica',
  country                     text not null default 'PE',
  maps_url                    text,
  logo_url                    text,
  no_show_restriction_count   int  not null default 3,
  -- e.g. {"1":{"open":"09:00","close":"19:00"}, ...} keyed by DOW (0=Sunday)
  -- also accepts day names ("monday", "Monday") and {open/close} or {start/end}.
  opening_hours               jsonb not null default '{}'::jsonb,
  timezone                    text not null default 'America/Lima',
  updated_at                  timestamptz not null default now()
);

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         text check (role in ('admin', 'barber')),
  display_name text,
  created_at   timestamptz not null default now()
);

create table if not exists public.barbers (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  specialty        text,
  description      text,
  photo_url        text,
  logo_overlay_url text,
  active           boolean not null default true,
  sort_order       int not null default 0,
  schedule         jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);

create table if not exists public.services (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  duration_min int not null check (duration_min > 0),
  price_cents  int not null check (price_cents >= 0),
  image_url   text,
  active      boolean not null default true,
  sort_order  int not null default 0
);

create table if not exists public.customers (
  id        uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone     text not null unique,
  notes     text,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id                      uuid primary key default gen_random_uuid(),
  code                    text not null unique,
  service_id              uuid not null references public.services (id),
  -- NULL until the "any barber" request is assigned by create_booking.
  barber_id               uuid references public.barbers (id),
  customer_id             uuid not null references public.customers (id),
  starts_at               timestamptz not null,
  ends_at                 timestamptz not null,
  duration_min            int not null check (duration_min > 0),
  price_cents             int not null check (price_cents >= 0),
  status                  text not null default 'pending_customer'
                            check (status in (
                              'pending_customer', 'pending_admin', 'confirmed',
                              'rejected', 'cancelled', 'attended', 'no_show', 'expired'
                            )),
  source                  text not null default 'web',
  confirmation_token_hash text,
  customer_confirmed_at   timestamptz,
  reminder_sent_at        timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  -- explicit validation requested in the spec
  constraint bookings_end_after_start check (ends_at > starts_at)
);

create table if not exists public.booking_tokens (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  token_hash text not null unique,
  kind       text not null check (kind in ('manage', 'confirm', 'cancel', 'reminder')),
  expires_at timestamptz,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.schedules (
  id         uuid primary key default gen_random_uuid(),
  -- NULL = global schedule (applies to every barber without a specific one)
  barber_id  uuid references public.barbers (id) on delete cascade,
  weekday    int not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time   time not null,
  active     boolean not null default true,
  constraint schedules_valid_range check (end_time > start_time)
);

create table if not exists public.breaks (
  id         uuid primary key default gen_random_uuid(),
  barber_id  uuid references public.barbers (id) on delete cascade,
  weekday    int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time   time not null,
  constraint breaks_valid_range check (end_time > start_time)
);

create table if not exists public.days_off (
  id        uuid primary key default gen_random_uuid(),
  barber_id uuid references public.barbers (id) on delete cascade,
  date      date not null,
  reason    text
);

create table if not exists public.blocked_slots (
  id        uuid primary key default gen_random_uuid(),
  barber_id uuid references public.barbers (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  reason    text,
  constraint blocked_slots_valid_range check (ends_at > starts_at)
);

create table if not exists public.notification_logs (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings (id) on delete set null,
  channel    text not null check (channel in ('whatsapp', 'webhook', 'manual_link')),
  event      text not null,
  payload    jsonb not null default '{}'::jsonb,
  status     text not null,
  error      text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id        uuid primary key default gen_random_uuid(),
  actor_id  uuid,
  action    text not null,
  entity    text not null,
  entity_id uuid,
  "before"  jsonb,
  "after"   jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.webhook_events (
  id        uuid primary key default gen_random_uuid(),
  provider  text not null,
  event_id  text not null unique,
  payload   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. Indexes
-- -----------------------------------------------------------------------------
create index if not exists bookings_starts_at_idx       on public.bookings (starts_at);
create index if not exists bookings_barber_starts_at_idx on public.bookings (barber_id, starts_at);
create index if not exists bookings_status_idx          on public.bookings (status);
create index if not exists booking_tokens_booking_idx   on public.booking_tokens (booking_id);
create index if not exists bookings_customer_idx        on public.bookings (customer_id);

-- -----------------------------------------------------------------------------
-- 4. Overlap protection (only ASSIGNED barbers need the exclusion constraint)
-- -----------------------------------------------------------------------------
-- pending_customer / pending_admin / confirmed bookings hold a barber's time.
-- Rejected / cancelled / expired / attended / no_show rows are ignored.
-- barber_id IS NULL rows are intentionally NOT constrained (assignment happens
-- atomically inside create_booking before the row is inserted).
alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (status in ('pending_customer', 'pending_admin', 'confirmed')
         and barber_id is not null);

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

drop trigger if exists business_settings_set_updated_at on public.business_settings;
create trigger business_settings_set_updated_at
  before update on public.business_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Seed
-- -----------------------------------------------------------------------------
insert into public.business_settings (id) values (1)
  on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 6. Helper: admin check (SECURITY DEFINER avoids RLS recursion on profiles)
-- -----------------------------------------------------------------------------
create or replace function public.current_user_is_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. Opening-hours / availability helpers
-- -----------------------------------------------------------------------------

-- Reads business_settings.opening_hours for a given date. Supports numeric
-- weekday keys ("0".."6"), day names and {open,close} / {start,end} objects.
create or replace function public.opening_window(
  p_date date,
  out o_start time,
  out o_end time
)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_oh   jsonb;
  v_dow  int := extract(dow from p_date)::int;
  v_day  text;
  v_node jsonb;
begin
  o_start := null;
  o_end   := null;

  select opening_hours into v_oh from public.business_settings where id = 1;
  if v_oh is null then return; end if;

  v_node := v_oh -> (v_dow::text);

  if v_node is null then
    v_day := case v_dow
      when 0 then 'sunday'   when 1 then 'monday'   when 2 then 'tuesday'
      when 3 then 'wednesday' when 4 then 'thursday' when 5 then 'friday'
      else 'saturday' end;
    v_node := coalesce(v_oh -> v_day, v_oh -> initcap(v_day), v_oh -> upper(v_day));
  end if;

  -- Also tolerate a flat {open, close} object.
  if v_node is null then v_node := v_oh; end if;
  if jsonb_typeof(v_node) is distinct from 'object' then return; end if;

  o_start := nullif(v_node ->> 'open', '')::time;
  o_end   := nullif(v_node ->> 'close', '')::time;
  if o_start is null then o_start := nullif(v_node ->> 'start', '')::time; end if;
  if o_end   is null then o_end   := nullif(v_node ->> 'end', '')::time; end if;

exception when others then
  o_start := null;
  o_end   := null;
end $$;

-- Working windows for a barber on a date:
--   barber-specific schedules > global schedules > opening_hours fallback.
create or replace function public.day_windows(p_barber uuid, p_date date)
returns table (start_time time, end_time time)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_dow int := extract(dow from p_date)::int;
  v_n   int;
begin
  select count(*) into v_n
  from public.schedules s
  where s.active and s.weekday = v_dow and s.barber_id = p_barber;

  if v_n > 0 then
    return query
      select s.start_time, s.end_time
      from public.schedules s
      where s.active and s.weekday = v_dow and s.barber_id = p_barber
      order by s.start_time;
    return;
  end if;

  select count(*) into v_n
  from public.schedules s
  where s.active and s.weekday = v_dow and s.barber_id is null;

  if v_n > 0 then
    return query
      select s.start_time, s.end_time
      from public.schedules s
      where s.active and s.weekday = v_dow and s.barber_id is null
      order by s.start_time;
    return;
  end if;

  return query
    select w.o_start, w.o_end
    from public.opening_window(p_date) w
    where w.o_start is not null and w.o_end is not null;
end $$;

-- Is [p_start, p_end) completely free for a concrete barber?
-- Checks: working window, breaks, days_off, blocked_slots and active bookings.
create or replace function public.is_slot_free(
  p_barber uuid,
  p_start  timestamptz,
  p_end    timestamptz
)
returns boolean
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_tz      text;
  v_local   timestamp;
  v_start_t time;
  v_end_t   time;
  v_dow     int;
  v_day     date;
  v_ow      record;
begin
  if p_barber is null or p_start is null or p_end is null or p_end <= p_start then
    return false;
  end if;

  select coalesce(timezone, 'America/Lima') into v_tz
  from public.business_settings where id = 1;

  v_local   := p_start at time zone v_tz;
  v_start_t := v_local::time;
  v_end_t   := (p_end at time zone v_tz)::time;
  v_dow     := extract(dow from v_local)::int;
  v_day     := v_local::date;

  -- Must fit inside exactly one working window (prefer barber-specific rows).
  if exists (select 1 from public.schedules s
             where s.active and s.weekday = v_dow and s.barber_id = p_barber) then
    if not exists (select 1 from public.schedules s
                   where s.active and s.weekday = v_dow and s.barber_id = p_barber
                     and s.start_time <= v_start_t and s.end_time >= v_end_t) then
      return false;
    end if;
  elsif exists (select 1 from public.schedules s
                where s.active and s.weekday = v_dow and s.barber_id is null) then
    if not exists (select 1 from public.schedules s
                   where s.active and s.weekday = v_dow and s.barber_id is null
                     and s.start_time <= v_start_t and s.end_time >= v_end_t) then
      return false;
    end if;
  else
    select w.o_start, w.o_end into v_ow from public.opening_window(v_day) w;
    if v_ow.o_start is null or v_ow.o_end is null
       or v_start_t < v_ow.o_start or v_end_t > v_ow.o_end then
      return false;
    end if;
  end if;

  -- Breaks (time-of-day comparison in the business timezone).
  if exists (
    select 1 from public.breaks br
    where (br.barber_id = p_barber or br.barber_id is null)
      and br.weekday = v_dow
      and br.start_time < v_end_t and v_start_t < br.end_time
  ) then return false; end if;

  -- Days off.
  if exists (
    select 1 from public.days_off d
    where (d.barber_id = p_barber or d.barber_id is null)
      and d.date = v_day
  ) then return false; end if;

  -- Manually blocked ranges.
  if exists (
    select 1 from public.blocked_slots b
    where (b.barber_id = p_barber or b.barber_id is null)
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_start, p_end, '[)')
  ) then return false; end if;

  -- Active bookings (pending / confirmed hold the slot).
  if exists (
    select 1 from public.bookings b
    where b.barber_id = p_barber
      and b.status in ('pending_customer', 'pending_admin', 'confirmed')
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_start, p_end, '[)')
  ) then return false; end if;

  return true;
end $$;

-- Available slots across p_days starting at p_date, ordered by absolute
-- distance from p_requested (NULL => chronological). Used by create_booking
-- and by the alternatives list.
create or replace function public.available_slots(
  p_date       date,
  p_duration_min int,
  p_barber      uuid default null,
  p_requested   timestamptz default null,
  p_days        int default 1,
  p_limit       int default 5
)
returns table (slot_start timestamptz, slot_barber_id uuid, slot_end timestamptz)
language sql stable security definer
set search_path = public, pg_temp
as $$
  with params as (
    select coalesce(timezone, 'America/Lima') as tz,
           coalesce(slot_interval_min, 30)    as iv
    from public.business_settings where id = 1
  ),
  days as (
    select g::date as d
    from generate_series(p_date::timestamp,
                         (p_date + (p_days - 1))::timestamp,
                         interval '1 day') g
  ),
  barber_list as (
    select b.id from public.barbers b
    where b.active and (p_barber is null or b.id = p_barber)
  ),
  windows as (
    select b.id as barber_id, d.d as day, w.start_time, w.end_time
    from barber_list b
    cross join days d
    cross join lateral public.day_windows(b.id, d.d) w
  ),
  candidates as (
    select c.barber_id,
           (c.day + c.start_time + (k.k * (p.iv || ' minutes')::interval))
             at time zone p.tz as slot_start
    from windows c
    cross join params p
    cross join lateral generate_series(
      0,
      floor(extract(epoch from (c.end_time - c.start_time)) / 60)::int - p_duration_min,
      p.iv
    ) k(k)
  ),
  valid as (
    select v.barber_id,
           v.slot_start,
           v.slot_start + (p_duration_min || ' minutes')::interval as slot_end
    from candidates v
    where public.is_slot_free(v.barber_id, v.slot_start,
             v.slot_start + (p_duration_min || ' minutes')::interval)
  )
  select v.slot_start, v.barber_id, v.slot_end
  from valid v
  order by
    case when p_requested is null then 0::numeric
         else abs(extract(epoch from (v.slot_start - p_requested))) end,
    v.slot_start,
    v.barber_id
  limit greatest(p_limit, 0);
$$;

-- JSON representation of alternatives (used in conflict responses).
create or replace function public.alternative_slots_json(
  p_date       date,
  p_duration_min int,
  p_barber      uuid,
  p_requested   timestamptz,
  p_limit       int default 5
)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'starts_at',  s.slot_start,
        'barber_id',  s.slot_barber_id,
        'barber_name', b.name
      ) order by s.slot_start, s.slot_barber_id
    ),
    '[]'::jsonb
  )
  from public.available_slots(p_date, p_duration_min, p_barber, p_requested, 7, p_limit) s
  left join public.barbers b on b.id = s.slot_barber_id;
$$;

-- -----------------------------------------------------------------------------
-- 8. PUBLIC RPC — create_booking
--    Never raises for business conflicts: returns ok=false + conflict=true.
-- -----------------------------------------------------------------------------
create or replace function public.create_booking(
  p_service uuid,
  p_barber  uuid,
  p_date    date,
  p_time    time,
  p_name    text,
  p_phone   text,
  p_consent bool,
  p_notes   text default null
)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_service     public.services%rowtype;
  v_settings    public.business_settings%rowtype;
  v_barber      public.barbers%rowtype;
  v_barber_id   uuid;
  v_tz          text;
  v_start       timestamptz;
  v_end         timestamptz;
  v_code        text;
  v_token       text;
  v_manage      text;
  v_token_hash  text;
  v_manage_hash text;
  v_customer_id uuid;
  v_booking_id  uuid;
  v_alt         jsonb := '[]'::jsonb;
  v_lock        bigint;
  v_noshow      int;
  v_noshow_max  int;
  v_now         timestamptz := now();
begin
  select * into v_service from public.services where id = p_service and active;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'service_unavailable');
  end if;

  select * into v_settings from public.business_settings where id = 1;
  v_tz := coalesce(v_settings.timezone, 'America/Lima');

  if p_consent is distinct from true then
    return jsonb_build_object('ok', false, 'error', 'consent_required');
  end if;
  if p_name is null or btrim(p_name) = '' or p_phone is null or btrim(p_phone) = '' then
    return jsonb_build_object('ok', false, 'error', 'invalid_customer');
  end if;
  if p_date is null or p_time is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_slot');
  end if;

  -- No-show restriction (configurable).
  v_noshow_max := coalesce(v_settings.no_show_restriction_count, 3);
  select count(*) into v_noshow
  from public.bookings b
  join public.customers c on c.id = b.customer_id
  where c.phone = btrim(p_phone) and b.status = 'no_show';

  if v_noshow >= v_noshow_max then
    return jsonb_build_object('ok', false, 'error', 'restricted',
                              'message', 'Reserva no disponible por inasistencias previas.');
  end if;

  v_start := (p_date + p_time) at time zone v_tz;
  v_end   := v_start + (v_service.duration_min || ' minutes')::interval;

  -- Serialize per barber (or globally for "any barber") for this transaction.
  v_lock := case when p_barber is null
                 then hashtextextended('any_barber', 0)
                 else hashtextextended(p_barber::text, 0) end;
  perform pg_advisory_xact_lock(v_lock);

  if p_barber is not null then
    select * into v_barber from public.barbers where id = p_barber and active;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'barber_unavailable');
    end if;
    v_barber_id := p_barber;

    if not public.is_slot_free(v_barber_id, v_start, v_end) then
      v_alt := public.alternative_slots_json(
        p_date, v_service.duration_min, v_barber_id, v_start, 5);
      return jsonb_build_object('ok', false, 'conflict', true,
                                'error', 'slot_unavailable', 'alternatives', v_alt);
    end if;
  else
    -- Pick the first available barber (deterministic by sort_order then id).
    select b.* into v_barber
    from public.barbers b
    where b.active and public.is_slot_free(b.id, v_start, v_end)
    order by b.sort_order nulls last, b.id
    limit 1;

    if not found then
      v_alt := public.alternative_slots_json(
        p_date, v_service.duration_min, null, v_start, 5);
      return jsonb_build_object('ok', false, 'conflict', true,
                                'error', 'slot_unavailable', 'alternatives', v_alt);
    end if;
    v_barber_id := v_barber.id;
  end if;

  -- Upsert the customer by phone (phone is the stable identity).
  insert into public.customers (full_name, phone, notes)
  values (btrim(p_name), btrim(p_phone), p_notes)
  on conflict (phone) do update
    set full_name = excluded.full_name,
        notes     = coalesce(excluded.notes, public.customers.notes)
  returning id into v_customer_id;

  loop
    v_code := 'LB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.bookings where code = v_code);
  end loop;

  -- Opaque high-entropy tokens; only SHA-256 hashes are persisted.
  v_token       := replace(gen_random_uuid()::text, '-', '')
                   || replace(gen_random_uuid()::text, '-', '');
  v_manage      := replace(gen_random_uuid()::text, '-', '')
                   || replace(gen_random_uuid()::text, '-', '');
  v_token_hash  := encode(digest(v_token, 'sha256'), 'hex');
  v_manage_hash := encode(digest(v_manage, 'sha256'), 'hex');

  begin
    insert into public.bookings (
      code, service_id, barber_id, customer_id, starts_at, ends_at,
      duration_min, price_cents, status, source, confirmation_token_hash
    ) values (
      v_code, p_service, v_barber_id, v_customer_id, v_start, v_end,
      v_service.duration_min, v_service.price_cents, 'pending_customer', 'web', v_token_hash
    )
    returning id into v_booking_id;
  exception
    when sqlstate '23505' or sqlstate '23P01' then
      -- unique_violation / exclusion_violation: report alternatives, never raise.
      v_alt := public.alternative_slots_json(
        p_date, v_service.duration_min, v_barber_id, v_start, 5);
      return jsonb_build_object('ok', false, 'conflict', true,
                                'error', 'slot_unavailable', 'alternatives', v_alt);
  end;

  insert into public.booking_tokens (booking_id, token_hash, kind, expires_at)
  values
    (v_booking_id, v_token_hash, 'confirm',
     v_now + (coalesce(v_settings.confirmation_window_min, 15) || ' minutes')::interval),
    (v_booking_id, v_manage_hash, 'manage', v_now + interval '30 days'),
    (v_booking_id, encode(digest(v_manage || ':cancel', 'sha256'), 'hex'), 'cancel',
     v_now + interval '30 days');

  return jsonb_build_object(
    'ok',                 true,
    'booking_id',         v_booking_id,
    'code',               v_code,
    'starts_at',          v_start,
    'ends_at',            v_end,
    'confirmation_token', v_token,
    'manage_token',       v_manage,
    'price',              v_service.price_cents,
    'price_cents',        v_service.price_cents,
    'barber_name',        v_barber.name,
    'service_name',       v_service.name,
    'status',             'pending_customer',
    'alternative_slots',  v_alt
  );
end $$;

-- -----------------------------------------------------------------------------
-- 9. PUBLIC RPC — confirm_booking
-- -----------------------------------------------------------------------------
create or replace function public.confirm_booking(p_token text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text := encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  v_tok  public.booking_tokens%rowtype;
  v_b    public.bookings%rowtype;
begin
  select * into v_tok
  from public.booking_tokens
  where token_hash = v_hash and kind = 'confirm'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if v_tok.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'token_used');
  end if;
  if v_tok.expires_at is not null and v_tok.expires_at < now() then
    update public.bookings
       set status = 'expired', updated_at = now()
     where id = v_tok.booking_id and status = 'pending_customer';
    update public.booking_tokens set used_at = now() where id = v_tok.id;
    return jsonb_build_object('ok', false, 'error', 'token_expired');
  end if;

  select * into v_b from public.bookings where id = v_tok.booking_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_b.status not in ('pending_customer', 'pending_admin') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status', 'status', v_b.status);
  end if;

  -- Defensive re-check: another ACTIVE booking must not hold the same time.
  -- Exclude this booking itself (it is pending and therefore "active" too).
  if exists (
    select 1 from public.bookings b
    where b.id <> v_b.id
      and b.barber_id = v_b.barber_id
      and b.status in ('pending_customer', 'pending_admin', 'confirmed')
      and tstzrange(b.starts_at, b.ends_at, '[)')
          && tstzrange(v_b.starts_at, v_b.ends_at, '[)')
  ) then
    update public.bookings set status = 'expired', updated_at = now()
      where id = v_b.id and status = 'pending_customer';
    update public.booking_tokens set used_at = now() where id = v_tok.id;
    return jsonb_build_object('ok', false, 'conflict', true, 'error', 'slot_unavailable');
  end if;

  update public.bookings
     set status = 'confirmed', customer_confirmed_at = now(), updated_at = now()
   where id = v_b.id;

  update public.booking_tokens set used_at = now() where id = v_tok.id;

  return jsonb_build_object('ok', true, 'booking_id', v_b.id, 'code', v_b.code,
                            'status', 'confirmed', 'starts_at', v_b.starts_at);
end $$;

-- -----------------------------------------------------------------------------
-- 10. PUBLIC RPC — cancel_booking (manage/cancel token)
-- -----------------------------------------------------------------------------
create or replace function public.cancel_booking(p_token text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text := encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  v_tok  public.booking_tokens%rowtype;
  v_b    public.bookings%rowtype;
begin
  select * into v_tok
  from public.booking_tokens
  where token_hash = v_hash and kind in ('manage', 'cancel') and used_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if v_tok.expires_at is not null and v_tok.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'token_expired');
  end if;

  select * into v_b from public.bookings where id = v_tok.booking_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_b.status in ('attended', 'no_show') then
    return jsonb_build_object('ok', false, 'error', 'cannot_cancel', 'status', v_b.status);
  end if;

  if v_b.status <> 'cancelled' then
    update public.bookings
       set status = 'cancelled', updated_at = now()
     where id = v_b.id;

    insert into public.audit_logs (actor_id, action, entity, entity_id, "before", "after")
    values (null, 'customer_cancel', 'bookings', v_b.id,
            to_jsonb(v_b), jsonb_build_object('status', 'cancelled'));
  end if;

  -- Invalidate confirm/cancel/reminder tokens but keep the manage token so the
  -- customer can still read the cancelled booking.
  update public.booking_tokens
     set used_at = now()
   where booking_id = v_b.id and kind in ('confirm', 'cancel', 'reminder')
     and used_at is null;

  return jsonb_build_object('ok', true, 'booking_id', v_b.id, 'code', v_b.code,
                            'status', 'cancelled');
end $$;

-- -----------------------------------------------------------------------------
-- 11. CRON RPC — expire_pending_bookings
-- -----------------------------------------------------------------------------
create or replace function public.expire_pending_bookings()
returns integer
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_window int;
  v_count  int := 0;
begin
  select coalesce(confirmation_window_min, 15) into v_window
  from public.business_settings where id = 1;

  with expired as (
    update public.bookings
       set status = 'expired', updated_at = now()
     where status = 'pending_customer'
       and created_at < now() - make_interval(mins => v_window)
    returning id
  ), used_tokens as (
    update public.booking_tokens t
       set used_at = now()
     where t.booking_id in (select id from expired)
       and t.used_at is null
    returning t.id
  )
  select count(*) into v_count from expired;

  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- 12. PUBLIC RPC — get_booking_by_token (safe, minimal read)
-- -----------------------------------------------------------------------------
create or replace function public.get_booking_by_token(p_token text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text := encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  v_tok  public.booking_tokens%rowtype;
  v_b    public.bookings%rowtype;
  v_s    public.services%rowtype;
  v_bb   public.barbers%rowtype;
  v_st   public.business_settings%rowtype;
begin
  select * into v_tok
  from public.booking_tokens
  where token_hash = v_hash and kind in ('manage', 'cancel') and used_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if v_tok.expires_at is not null and v_tok.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'token_expired');
  end if;

  select * into v_b from public.bookings where id = v_tok.booking_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into v_s  from public.services where id = v_b.service_id;
  select * into v_bb from public.barbers  where id = v_b.barber_id;
  select * into v_st from public.business_settings where id = 1;

  return jsonb_build_object(
    'ok',                true,
    'code',              v_b.code,
    'status',            v_b.status,
    'starts_at',         v_b.starts_at,
    'ends_at',           v_b.ends_at,
    'service_name',      v_s.name,
    'barber_name',       v_bb.name,
    'customer_name',     (select c.full_name from public.customers c where c.id = v_b.customer_id),
    'price_cents',       v_b.price_cents,
    'address',           v_st.address,
    'address_reference', v_st.address_reference,
    'city',              v_st.city,
    'country',           v_st.country,
    'maps_url',          v_st.maps_url,
    'whatsapp_number',   v_st.whatsapp_number,
    'timezone',          v_st.timezone
  );
end $$;

-- -----------------------------------------------------------------------------
-- 13. ADMIN RPC — admin_set_status
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_status(p_booking uuid, p_status text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_b       public.bookings%rowtype;
  v_allowed boolean;
begin
  if not public.current_user_is_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  select * into v_b from public.bookings where id = p_booking;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if p_status is null or p_status not in (
    'pending_customer','pending_admin','confirmed','rejected',
    'cancelled','attended','no_show','expired'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;

  -- Allowed transitions. Terminal states cannot be changed.
  v_allowed := case
    when v_b.status in ('pending_customer', 'pending_admin')
      and p_status in ('pending_admin', 'confirmed', 'rejected', 'cancelled', 'expired')
      then true
    when v_b.status = 'confirmed'
      and p_status in ('attended', 'no_show', 'cancelled')
      then true
    else false
  end;

  if not v_allowed then
    return jsonb_build_object('ok', false, 'error', 'invalid_transition',
                              'from', v_b.status, 'to', p_status);
  end if;

  update public.bookings
     set status = p_status,
         customer_confirmed_at = case
           when p_status = 'confirmed' and customer_confirmed_at is null
           then now() else customer_confirmed_at end,
         updated_at = now()
   where id = p_booking;

  -- Invalidate confirm/cancel/reminder tokens on terminal outcomes.
  if p_status in ('rejected', 'cancelled', 'attended', 'no_show', 'expired') then
    update public.booking_tokens
       set used_at = now()
     where booking_id = p_booking
       and kind in ('confirm', 'cancel', 'reminder')
       and used_at is null;
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, "before", "after")
  values (auth.uid(), 'admin_set_status', 'bookings', p_booking,
          to_jsonb(v_b), jsonb_build_object('status', p_status));

  return jsonb_build_object('ok', true, 'booking_id', p_booking,
                            'code', v_b.code, 'status', p_status);
end $$;

-- -----------------------------------------------------------------------------
-- 14. Row Level Security
-- -----------------------------------------------------------------------------
alter table public.business_settings enable row level security;
alter table public.profiles          enable row level security;
alter table public.barbers           enable row level security;
alter table public.services          enable row level security;
alter table public.customers         enable row level security;
alter table public.bookings          enable row level security;
alter table public.booking_tokens    enable row level security;
alter table public.schedules         enable row level security;
alter table public.breaks            enable row level security;
alter table public.days_off          enable row level security;
alter table public.blocked_slots     enable row level security;
alter table public.notification_logs enable row level security;
alter table public.audit_logs        enable row level security;
alter table public.webhook_events    enable row level security;

-- Public reads: only active services/barbers, plus the single settings row.
create policy public_read_active_services on public.services
  for select to anon, authenticated using (active = true);

create policy public_read_active_barbers on public.barbers
  for select to anon, authenticated using (active = true);

create policy public_read_settings on public.business_settings
  for select to anon, authenticated using (id = 1);

-- NOTE: intentionally NO public/anom INSERT policies on customers or bookings.
-- All public writes must go through the SECURITY DEFINER RPCs above.

-- Authenticated admins (profiles.role = 'admin') have full access on every table.
-- Barber auth policies are intentionally skipped: `barbers.id` is not linked to
-- auth.users yet, so only admins may manage barber data for now.
do $$
declare
  t text;
begin
  foreach t in array array[
    'business_settings', 'profiles', 'barbers', 'services', 'customers',
    'bookings', 'booking_tokens', 'schedules', 'breaks', 'days_off',
    'blocked_slots', 'notification_logs', 'audit_logs', 'webhook_events'
  ] loop
    execute format($f$
      create policy admin_full_%1$s on public.%1$s
        for all to authenticated
        using (public.current_user_is_admin())
        with check (public.current_user_is_admin())
    $f$, t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 15. Privileges
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.services, public.barbers, public.business_settings to anon, authenticated;

-- RLS still restricts every authenticated write to admins only.
grant all on all tables in schema public to authenticated;

revoke all on function public.current_user_is_admin() from public;
revoke all on function public.opening_window(date) from public;
revoke all on function public.day_windows(uuid, date) from public;
revoke all on function public.is_slot_free(uuid, timestamptz, timestamptz) from public;
revoke all on function public.available_slots(date, integer, uuid, timestamptz, integer, integer) from public;
revoke all on function public.alternative_slots_json(date, integer, uuid, timestamptz, integer) from public;
revoke all on function public.create_booking(uuid, uuid, date, time, text, text, bool, text) from public;
revoke all on function public.confirm_booking(text) from public;
revoke all on function public.cancel_booking(text) from public;
revoke all on function public.expire_pending_bookings() from public;
revoke all on function public.get_booking_by_token(text) from public;
revoke all on function public.admin_set_status(uuid, text) from public;

grant execute on function public.current_user_is_admin() to anon, authenticated;
grant execute on function public.opening_window(date) to anon, authenticated;
grant execute on function public.day_windows(uuid, date) to anon, authenticated;
grant execute on function public.is_slot_free(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.available_slots(date, integer, uuid, timestamptz, integer, integer) to anon, authenticated;
grant execute on function public.alternative_slots_json(date, integer, uuid, timestamptz, integer) to anon, authenticated;
grant execute on function public.create_booking(uuid, uuid, date, time, text, text, bool, text) to anon, authenticated;
grant execute on function public.confirm_booking(text) to anon, authenticated;
grant execute on function public.cancel_booking(text) to anon, authenticated;
grant execute on function public.expire_pending_bookings() to authenticated;
grant execute on function public.get_booking_by_token(text) to anon, authenticated;
grant execute on function public.admin_set_status(uuid, text) to authenticated;

-- =============================================================================
-- Reminder / WhatsApp integration note (intentionally not implemented here):
--   A cron job should select confirmed bookings where reminder_sent_at is null
--   and starts_at <= now() + reminder_hours_before, call the REAL WhatsApp
--   Cloud API with server-side credentials, then update reminder_sent_at and
--   insert a notification_logs row with the real provider status / message id.
--   Do not simulate sends or mark rows as delivered without a real response.
-- =============================================================================
