begin;

create extension if not exists btree_gist;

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

create table public.businesses (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
	name text not null check (length(trim(name)) between 2 and 80),
	industry text not null check (industry in ('salon', 'auto_repair')),
	timezone text not null default 'Africa/Addis_Ababa' check (timezone in ('Africa/Addis_Ababa', 'UTC', 'Europe/London', 'America/New_York')),
	currency text not null default 'ETB' check (currency in ('ETB', 'USD', 'GBP')),
	phone text not null default '' check (length(phone) <= 40),
	opening_hours jsonb not null check (public.valid_hours(opening_hours)),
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
	created_at timestamptz not null default now(),
	foreign key (business_id, service_id) references public.services(business_id, id),
	check (ends_at > starts_at),
	exclude using gist (business_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
		where (status <> 'cancelled')
);

create index appointments_business_start on public.appointments(business_id, starts_at);

alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;

create policy business_owner_select on public.businesses for select to authenticated using (owner_id = (select auth.uid()));
create policy business_owner_insert on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()));
create policy business_owner_update on public.businesses for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy services_owner_select on public.services for select to authenticated using (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
);
create policy services_owner_insert on public.services for insert to authenticated with check (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
);
create policy services_owner_update on public.services for update to authenticated using (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
) with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy appointments_owner_select on public.appointments for select to authenticated using (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
);
create policy appointments_owner_insert on public.appointments for insert to authenticated with check (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
);
create policy appointments_owner_update on public.appointments for update to authenticated using (
	business_id in (select id from public.businesses where owner_id = (select auth.uid()))
) with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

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

revoke all on public.businesses, public.services, public.appointments from anon, authenticated;
grant select, insert, update on public.businesses, public.services, public.appointments to authenticated;
revoke all on function public.enforce_appointment() from public;

commit;
