-- CallFlow clone — local Postgres schema (v2).
--
-- Mirrors the tables of the original Supabase schema as seen in the demo video
-- (docs/APP_SPEC.md §7, docs/CLONE_SPEC.md §5), adapted for plain Postgres:
--   * users/sessions replace Supabase Auth; tenant isolation is enforced in the
--     API layer (every query scoped to the signed-in owner's business), not RLS.
--   * Booking rules (future-only, inside business hours, no overlaps) stay in the
--     database so dashboard, widget, portal and the voice agent obey them alike.
-- Loaded automatically by docker compose on first start of an empty volume.

begin;

create extension if not exists btree_gist;
create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------

create table users (
	id uuid primary key default gen_random_uuid(),
	email citext not null unique check (length(email) between 3 and 254),
	password_hash text not null,
	full_name text not null default '',
	email_verified boolean not null default false,
	status text not null default 'active' check (status in ('active', 'suspended')),
	last_sign_in_at timestamptz,
	created_at timestamptz not null default now()
);

create table sessions (
	token_hash text primary key,
	user_id uuid not null references users(id) on delete cascade,
	expires_at timestamptz not null,
	created_at timestamptz not null default now()
);
create index sessions_user on sessions(user_id);

-- A user becomes a client when they register in the portal ("Client Portal Active").
-- Bookings are linked to clients by email, so records made before registering show up.
create table client_profiles (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null unique references users(id) on delete cascade,
	full_name text not null default '',
	email citext not null,
	phone text not null default '',
	created_at timestamptz not null default now()
);

create table account_blocks (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references users(id) on delete cascade,
	internal_reason text not null default '',
	user_message text not null default '',
	send_email boolean not null default true,
	created_by uuid references users(id) on delete set null,
	lifted_at timestamptz,
	created_at timestamptz not null default now()
);

create table account_appeals (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null references users(id) on delete cascade,
	message text not null default '',
	documents jsonb not null default '[]',
	status text not null default 'pending' check (status in ('pending', 'approved', 'denied', 'info_requested')),
	admin_response text not null default '',
	reviewed_at timestamptz,
	created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Businesses (tenants)
-- ---------------------------------------------------------------------------

create table businesses (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null unique references users(id) on delete cascade,
	name text not null check (length(trim(name)) between 1 and 80),
	slug text not null unique,
	phone text not null default '',
	email text not null default '',
	address text not null default '',
	city text not null default '',
	state text not null default '',
	zip text not null default '',
	website text not null default '',
	social_links jsonb not null default '{}', -- {youtube|tiktok|instagram|facebook|telegram|...: url}
	logo_url text not null default '',
	timezone text not null default 'America/New_York',
	currency text not null default 'ETB',
	industry_id text not null default 'other' check (industry_id in (
		'real_estate', 'legal', 'medical', 'auto_dealership', 'salon_spa', 'fitness',
		'education', 'home_services', 'insurance', 'hospitality', 'retail', 'other')),
	plan text not null default 'free' check (plan in ('free', 'pro', 'business')),
	is_active boolean not null default true,
	chapa_secret_key text not null default '', -- encrypted; the business's own Chapa account
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create table business_hours (
	business_id uuid not null references businesses(id) on delete cascade,
	day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
	is_open boolean not null default true,
	open_time time not null default '09:00',
	close_time time not null default '17:00',
	primary key (business_id, day_of_week),
	check (open_time < close_time)
);

create table subscriptions (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	kind text not null default 'plan' check (kind in ('plan', 'website')),
	plan text not null default 'pro' check (plan in ('pro', 'business', 'website')),
	status text not null default 'active' check (status in ('active', 'canceled', 'past_due')),
	amount numeric(10,2) not null default 0,
	period_start timestamptz not null default now(),
	period_end timestamptz not null default now() + interval '30 days',
	payment_ref text not null default '', -- Chapa tx_ref of the payment
	created_at timestamptz not null default now()
);
create index subscriptions_business on subscriptions(business_id);

-- Every money movement, for the admin Payments/revenue views.
create table payments (
	id uuid primary key default gen_random_uuid(),
	business_id uuid references businesses(id) on delete set null,
	kind text not null check (kind in ('plan', 'website', 'deposit', 'appointment', 'order', 'cash')),
	amount numeric(12,2) not null check (amount >= 0),
	currency text not null default 'ETB',
	status text not null default 'succeeded' check (status in ('pending', 'succeeded', 'failed', 'refunded')),
	payment_ref text not null default '',
	payer_email text not null default '',
	description text not null default '',
	created_at timestamptz not null default now()
);
create index payments_business on payments(business_id, created_at desc);

-- A Chapa hosted checkout waiting to be paid. What to create once Chapa
-- confirms the payment lives here, keyed by our tx_ref, not in Chapa's
-- metadata; flipping status to 'paid' is the once-only fulfilment gate.
create table chapa_checkouts (
	tx_ref text primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	payee text not null check (payee in ('platform', 'business')),
	kind text not null check (kind in ('deposit', 'purchase', 'appointment', 'plan', 'website')),
	amount numeric(12,2) not null check (amount > 0),
	currency text not null check (currency in ('ETB', 'USD')),
	details jsonb not null default '{}',
	return_path text not null default '/',
	status text not null default 'pending' check (status in ('pending', 'paid')),
	created_at timestamptz not null default now(),
	paid_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Services, knowledge, agents, widgets
-- ---------------------------------------------------------------------------

create table services (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null check (length(trim(name)) between 1 and 120),
	description text not null default '',
	category text not null default '',
	duration_minutes integer not null default 30 check (duration_minutes between 5 and 480),
	price_type text not null default 'fixed' check (price_type in ('fixed', 'range', 'starting_at', 'call_for_price', 'free')),
	price numeric(12,2) not null default 0 check (price >= 0),
	price_max numeric(12,2),
	is_active boolean not null default true,
	template_key text not null default '',
	sort_order integer not null default 0,
	created_at timestamptz not null default now(),
	unique (business_id, id)
);

create table faqs (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	question text not null,
	answer text not null,
	category text not null default '',
	is_active boolean not null default true,
	template_key text not null default '',
	created_at timestamptz not null default now()
);
create index faqs_business on faqs(business_id);

-- "Import from website": one crawl + AI draft per run; the owner reviews the
-- draft and imports what they keep (src/lib/site-import).
create table site_imports (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	url text not null,
	status text not null default 'crawling' check (status in ('crawling', 'analyzing', 'ready', 'failed', 'imported')),
	pages_read integer not null default 0,
	message text not null default '',
	crawl jsonb not null default '{}',  -- origin, images (id -> src), socials, phones, emails
	draft jsonb,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index site_imports_business on site_imports(business_id, created_at desc);

create table agents (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null,
	voice text not null default 'alloy' check (voice in ('marin', 'cedar', 'alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse')),
	personality text not null default 'professional' check (personality in ('professional', 'friendly', 'formal', 'casual')),
	interruption_sensitivity text not null default 'medium' check (interruption_sensitivity in ('low', 'medium', 'high')),
	language text not null default 'en',
	greeting text not null default '',
	system_prompt text not null default '',
	is_active boolean not null default true,
	template_key text not null default '',
	max_duration_seconds integer not null default 600,
	created_at timestamptz not null default now()
);
create index agents_business on agents(business_id);

create table agent_services (
	agent_id uuid not null references agents(id) on delete cascade,
	service_id uuid not null references services(id) on delete cascade,
	primary key (agent_id, service_id)
);

create table widgets (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	agent_id uuid references agents(id) on delete set null,
	name text not null default 'Website Widget',
	position text not null default 'bottom-right',
	color text not null default '#dc2626',
	greeting text not null default '',
	theme text not null default 'dark' check (theme in ('dark', 'light')),
	is_active boolean not null default true,
	impressions integer not null default 0,
	interactions integer not null default 0,
	created_at timestamptz not null default now()
);

create table agency_websites (
	business_id uuid primary key references businesses(id) on delete cascade,
	slug text not null unique,
	template text not null default 'clarity' check (template in ('clarity', 'pulse', 'serenity')),
	primary_color text not null default '#dc2626',
	secondary_color text not null default '#111827',
	font text not null default 'Inter',
	agent_id uuid references agents(id) on delete set null,
	content jsonb not null default '{}',
	is_published boolean not null default false,
	subscription_status text not null default 'none' check (subscription_status in ('none', 'active', 'canceled')),
	subscription_period_end timestamptz,
	updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalog & commerce
-- ---------------------------------------------------------------------------

create table catalog_items (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	item_type text not null default 'service' check (item_type in (
		'service', 'product', 'listing', 'package', 'class', 'consultation', 'membership',
		'estimate', 'review', 'custom', 'event', 'appointment')),
	title text not null,
	description text not null default '',
	category text not null default '',
	price numeric(12,2) not null default 0,
	price_max numeric(12,2),
	price_type text not null default 'fixed' check (price_type in ('fixed', 'range', 'starting_at', 'call_for_price', 'free')),
	status text not null default 'active' check (status in ('active', 'inactive', 'sold', 'completed')),
	visible_to_ai boolean not null default true,
	is_featured boolean not null default false,
	storefront_enabled boolean not null default true,
	images text[] not null default '{}',
	photo_captions jsonb not null default '{}', -- image url -> owner-approved caption the AI narrates
	features text[] not null default '{}',
	details jsonb not null default '[]',
	agent_id uuid references agents(id) on delete set null,
	deposit_amount numeric(12,2),
	address text not null default '',
	city text not null default '',
	state text not null default '',
	zip text not null default '',
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index catalog_items_business on catalog_items(business_id);

create table catalog_views (
	id bigserial primary key,
	item_id uuid not null references catalog_items(id) on delete cascade,
	viewed_at timestamptz not null default now()
);

create table catalog_inquiries (
	id uuid primary key default gen_random_uuid(),
	item_id uuid not null references catalog_items(id) on delete cascade,
	business_id uuid not null references businesses(id) on delete cascade,
	client_name text not null default '',
	client_email citext not null,
	client_phone text not null default '',
	message text not null,
	reply text not null default '',
	replied_at timestamptz,
	status text not null default 'pending' check (status in ('pending', 'replied')),
	created_at timestamptz not null default now()
);

create table item_bookings (
	id uuid primary key default gen_random_uuid(),
	item_id uuid not null references catalog_items(id) on delete cascade,
	business_id uuid not null references businesses(id) on delete cascade,
	client_name text not null default '',
	client_email citext not null,
	client_phone text not null default '',
	deposit_amount numeric(12,2) not null default 0,
	payment_ref text not null default '',
	status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
	scheduled_at timestamptz,
	notes text not null default '',
	created_at timestamptz not null default now()
);

-- A payment creates at most one deposit booking.
create unique index item_bookings_payment_ref on item_bookings(payment_ref) where payment_ref <> '';

create table item_orders (
	id uuid primary key default gen_random_uuid(),
	order_number text not null unique default lpad((floor(random() * 100000000))::text, 8, '0'),
	item_id uuid references catalog_items(id) on delete set null,
	business_id uuid not null references businesses(id) on delete cascade,
	buyer_name text not null default '',
	buyer_email citext not null,
	buyer_phone text not null default '',
	purchase_price numeric(12,2) not null default 0,
	payment_ref text unique,
	payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
	status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
	ship_address text not null default '',
	ship_city text not null default '',
	ship_state text not null default '',
	ship_zip text not null default '',
	ship_country text not null default '',
	notes text not null default '',
	tracking_number text not null default '',
	carrier text not null default '',
	created_at timestamptz not null default now()
);

create table order_events (
	id uuid primary key default gen_random_uuid(),
	order_id uuid not null references item_orders(id) on delete cascade,
	type text not null default 'update',
	title text not null,
	description text not null default '',
	location text not null default '',
	created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Calls, bookings, leads
-- ---------------------------------------------------------------------------

create table conversations (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	agent_id uuid references agents(id) on delete set null,
	caller_name text not null default '',
	caller_phone text not null default '',
	caller_email text not null default '',
	source text not null default 'voice' check (source in ('voice', 'form', 'phone')),
	status text not null default 'active' check (status in ('active', 'completed', 'in_progress', 'failed')),
	sentiment text check (sentiment in ('positive', 'neutral', 'negative')),
	booked boolean not null default false,
	duration_seconds integer,
	external_id text not null default '',
	started_at timestamptz not null default now(),
	ended_at timestamptz
);
create index conversations_business on conversations(business_id, started_at desc);

create table conversation_messages (
	id bigserial primary key,
	conversation_id uuid not null references conversations(id) on delete cascade,
	role text not null check (role in ('assistant', 'user', 'tool')),
	content text not null,
	created_at timestamptz not null default now()
);
create index conversation_messages_conv on conversation_messages(conversation_id, id);

create table appointments (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	agent_id uuid references agents(id) on delete set null,
	service_id uuid references services(id) on delete set null,
	item_id uuid references catalog_items(id) on delete set null,
	conversation_id uuid references conversations(id) on delete set null,
	service_name text not null default '',
	interest text not null default '',
	customer_name text not null check (length(trim(customer_name)) between 1 and 120),
	customer_email citext not null default '',
	customer_phone text not null default '',
	budget text not null default '',
	notes text not null default '',
	scheduled_at timestamptz not null,
	duration_minutes integer not null default 30 check (duration_minutes between 5 and 480),
	ends_at timestamptz not null,
	status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
	payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'cash', 'paid')),
	payment_method text not null default '' check (payment_method in ('', 'cash', 'online')),
	amount_paid numeric(12,2) not null default 0,
	source text not null default 'form' check (source in ('form', 'voice', 'dashboard', 'portal', 'phone')),
	created_at timestamptz not null default now(),
	exclude using gist (business_id with =, tstzrange(scheduled_at, ends_at, '[)') with &&)
		where (status <> 'cancelled')
);
create index appointments_business_start on appointments(business_id, scheduled_at);
create index appointments_customer_email on appointments(customer_email);

create table leads (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	conversation_id uuid references conversations(id) on delete set null,
	name text not null default '',
	email text not null default '',
	phone text not null default '',
	interest text not null default '',
	notes text not null default '',
	status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'converted', 'lost')),
	created_at timestamptz not null default now()
);
create index leads_business on leads(business_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Notifications & support
-- ---------------------------------------------------------------------------

create table notifications (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	type text not null,
	title text not null,
	description text not null default '',
	link text not null default '',
	is_read boolean not null default false,
	created_at timestamptz not null default now()
);
create index notifications_business on notifications(business_id, created_at desc);

create table support_tickets (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	client_user_id uuid references users(id) on delete set null,
	client_name text not null default '',
	client_email citext not null default '',
	subject text not null,
	status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create table support_messages (
	id bigserial primary key,
	ticket_id uuid not null references support_tickets(id) on delete cascade,
	sender_role text not null check (sender_role in ('client', 'staff')),
	body text not null default '',
	attachment_url text not null default '',
	attachment_name text not null default '',
	attachment_size integer,
	created_at timestamptz not null default now()
);

create table analytics_events (
	id bigserial primary key,
	business_id uuid references businesses(id) on delete cascade,
	type text not null,
	data jsonb not null default '{}',
	created_at timestamptz not null default now()
);

create table system_settings (
	key text primary key,
	value jsonb not null,
	updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Booking rules
-- ---------------------------------------------------------------------------

-- New/moved appointments: ends_at from duration, future-only, inside opening hours
-- in the business time zone. Overlaps are rejected by the exclusion constraint.
create function enforce_appointment() returns trigger
language plpgsql as $$
declare tz text; hours business_hours; local_start timestamp; local_end timestamp;
begin
	new.ends_at := new.scheduled_at + make_interval(mins => new.duration_minutes);
	if TG_OP = 'UPDATE' and new.scheduled_at = old.scheduled_at and new.duration_minutes = old.duration_minutes then
		return new;
	end if;
	if new.scheduled_at <= now() or new.scheduled_at > now() + interval '366 days' then
		raise exception 'Choose a future time within the next year.';
	end if;
	select timezone into tz from businesses where id = new.business_id;
	local_start := new.scheduled_at at time zone tz;
	local_end := new.ends_at at time zone tz;
	select * into hours from business_hours
		where business_id = new.business_id and day_of_week = extract(dow from local_start)::smallint;
	if hours.business_id is not null and (not hours.is_open or local_start::date <> local_end::date
		or local_start::time < hours.open_time or local_end::time > hours.close_time) then
		raise exception 'Choose a time within business hours.';
	end if;
	return new;
end;
$$;

create trigger enforce_appointment before insert or update on appointments
for each row execute function enforce_appointment();

-- Plan booking limits (APP_SPEC §9): Free = 5 bookings in total, Pro = 99 per
-- billing period, Business = unlimited. Enforced here so every path (widget,
-- voice agent, dashboard, portal) follows the same rule.
create function enforce_booking_limit() returns trigger
language plpgsql as $$
declare plan_id text; period_start timestamptz; used integer; max_bookings integer;
begin
	select plan into plan_id from businesses where id = new.business_id;
	max_bookings := case plan_id when 'free' then 5 when 'pro' then 99 else null end;
	if max_bookings is null then
		return new;
	end if;
	if plan_id <> 'free' then
		select max(s.period_start) into period_start from subscriptions s
		where s.business_id = new.business_id and s.kind = 'plan' and s.plan = plan_id and s.period_end > now();
	end if;
	select count(*) into used from appointments
	where business_id = new.business_id and status <> 'cancelled'
	  and (period_start is null or created_at >= period_start);
	if used >= max_bookings then
		raise exception 'This business has reached its booking limit — please contact them directly.';
	end if;
	return new;
end;
$$;

create trigger enforce_booking_limit before insert on appointments
for each row execute function enforce_booking_limit();

commit;
