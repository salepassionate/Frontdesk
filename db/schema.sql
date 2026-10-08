-- Frontdesk local Postgres schema (replaces supabase/schema.sql).
--
-- Differences from the Supabase version:
--   * users/sessions tables replace Supabase Auth; tenant isolation is done in
--     the app's API routes (every query is scoped to the signed-in owner's
--     business) instead of row-level security on auth.uid().
--   * businesses gain AI receptionist settings (greeting, personality, FAQs,
--     transfer contacts).
--   * calls and messages tables are written by the AI receptionist.
-- Booking rules (opening hours, no overlaps, future-only) are unchanged and
-- still enforced by the database, so dashboard and AI bookings obey them alike.

begin;

create extension if not exists btree_gist;
create extension if not exists citext;

create function public.valid_hours(hours jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare entry jsonb; position integer;
begin
	if jsonb_typeof(hours) <> 'array' or jsonb_array_length(hours) <> 7 then return false; end if;
	for position in 0..6 loop
		entry := hours -> position;
		if jsonb_typeof(entry) <> 'object'
			or (entry ->> 'day') is distinct from position::text
			or jsonb_typeof(entry -> 'closed') is distinct from 'boolean'
			or coalesce(entry ->> 'open', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
			or coalesce(entry ->> 'close', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
			or (entry ->> 'open') >= (entry ->> 'close') then return false;
		end if;
	end loop;
	return true;
end;
$$;

create table public.users (
	id uuid primary key default gen_random_uuid(),
	email citext not null unique check (length(email) between 3 and 254),
	password_hash text not null,
	created_at timestamptz not null default now()
);

create table public.sessions (
	token_hash text primary key,
	user_id uuid not null references public.users(id) on delete cascade,
	expires_at timestamptz not null,
	created_at timestamptz not null default now()
);
create index sessions_user on public.sessions(user_id);

create table public.businesses (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null unique references public.users(id) on delete cascade,
	name text not null check (length(trim(name)) between 2 and 80),
	industry text not null check (industry in ('salon', 'auto_repair', 'restaurant', 'clinic', 'dental', 'real_estate', 'retail', 'other')),
	timezone text not null default 'Africa/Addis_Ababa' check (timezone in ('Africa/Addis_Ababa', 'UTC', 'Europe/London', 'America/New_York')),
	currency text not null default 'ETB' check (currency in ('ETB', 'USD', 'GBP')),
	phone text not null default '' check (length(phone) <= 40),
	opening_hours jsonb not null check (public.valid_hours(opening_hours)),
	-- AI receptionist settings
	ai_enabled boolean not null default true,
	ai_greeting text not null default '' check (length(ai_greeting) <= 300),
	ai_personality text not null default '' check (length(ai_personality) <= 2000),
	ai_faqs jsonb not null default '[]' check (jsonb_typeof(ai_faqs) = 'array'),
	ai_transfer_contacts jsonb not null default '[]' check (jsonb_typeof(ai_transfer_contacts) = 'array'),
	created_at timestamptz not null default now()
);

create table public.services (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references public.businesses(id) on delete cascade,
	name text not null check (length(trim(name)) between 2 and 80),
	duration_minutes integer not null check (duration_minutes between 5 and 480),
	price numeric(12,2) not null default 0 check (price between 0 and 1000000),
	active boolean not null default true,
	unique (business_id, id)
);

create table public.calls (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references public.businesses(id) on delete cascade,
	external_id text not null default '',
	caller_phone text not null default '',
	started_at timestamptz not null default now(),
	ended_at timestamptz,
	duration_seconds numeric(10,1),
	outcomes text[] not null default '{}',
	transcript jsonb not null default '[]',
	created_at timestamptz not null default now()
);
create index calls_business_start on public.calls(business_id, started_at desc);

create table public.appointments (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references public.businesses(id) on delete cascade,
	service_id uuid not null,
	customer_name text not null check (length(trim(customer_name)) between 2 and 80),
	customer_phone text not null check (customer_phone ~ '^[+0-9][0-9 ().-]{5,39}$'),
	starts_at timestamptz not null,
	ends_at timestamptz not null,
	status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
	notes text not null default '' check (length(notes) <= 500),
	source text not null default 'dashboard' check (source in ('dashboard', 'ai')),
	created_at timestamptz not null default now(),
	foreign key (business_id, service_id) references public.services(business_id, id),
	check (ends_at > starts_at),
	exclude using gist (business_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
		where (status <> 'cancelled')
);
create index appointments_business_start on public.appointments(business_id, starts_at);

create table public.messages (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references public.businesses(id) on delete cascade,
	call_external_id text not null default '',
	caller_name text not null default '',
	callback_number text not null default '',
	body text not null default '',
	status text not null default 'new' check (status in ('new', 'done')),
	created_at timestamptz not null default now()
);
create index messages_business_created on public.messages(business_id, created_at desc);

create function public.enforce_appointment() returns trigger
language plpgsql set search_path = public as $$
declare business public.businesses; service public.services; local_start timestamp; local_end timestamp; hours jsonb;
begin
	if TG_OP = 'UPDATE' then
		if new.business_id <> old.business_id or new.service_id <> old.service_id
			or new.starts_at <> old.starts_at or new.ends_at <> old.ends_at then
			raise exception 'Cancel and rebook to change the appointment time or service.';
		end if;
		if old.status <> 'scheduled' and new.status <> old.status then
			raise exception 'Completed and cancelled appointments cannot be reopened.';
		end if;
		if new.status = 'completed' and new.ends_at > now() then
			raise exception 'An appointment cannot be completed before its end time.';
		end if;
		return new;
	end if;
	if new.status <> 'scheduled' then raise exception 'New appointments must be scheduled.'; end if;
	select * into business from public.businesses where id = new.business_id for share;
	select * into service from public.services where business_id = new.business_id and id = new.service_id and active for share;
	if business.id is null or service.id is null then raise exception 'Choose an active service for this business.'; end if;
	if new.starts_at <= now() or new.starts_at > now() + interval '366 days' then
		raise exception 'Choose a future appointment within the next year.';
	end if;
	new.ends_at := new.starts_at + make_interval(mins => service.duration_minutes);
	local_start := new.starts_at at time zone business.timezone;
	local_end := new.ends_at at time zone business.timezone;
	hours := business.opening_hours -> extract(dow from local_start)::integer;
	if (hours ->> 'closed')::boolean or local_start::date <> local_end::date
		or local_start::time < (hours ->> 'open')::time or local_end::time > (hours ->> 'close')::time then
		raise exception 'Choose a time within business opening hours.';
	end if;
	return new;
end;
$$;

create trigger enforce_appointment before insert or update on public.appointments
for each row execute function public.enforce_appointment();

commit;
