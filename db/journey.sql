-- Customer journey (Phase 1): one card per buyer, a timeline of everything
-- they did, and a sales pipeline stage. Safe to re-run: tables are created
-- if missing and the functions/triggers are replaced. New databases load it
-- automatically (docker-compose.yml, after schema.sql and skills.sql); for an
-- existing one:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/journey.sql
--
-- The database keeps the cards current itself: whatever writes a lead,
-- inquiry, appointment, deposit or order (the dashboard, the website or the
-- Python voice receptionist) also touches that buyer's card through the
-- triggers below. Where a buyer first came from is read from the
-- transaction/session setting `frontdesk.source` (set by whoever writes).

begin;

create table if not exists customers (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null default '',
	phone text not null default '',
	phone_key text not null default '', -- last 9 digits: 0911…, +251911… and 251911… match
	email citext not null default '',
	source text not null default '',    -- first touch: tiktok, telegram, facebook, website, referral, walk_in…
	stage text not null default 'new' check (stage in
		('new', 'engaged', 'visit_booked', 'visited', 'reserved', 'paying', 'handed_over', 'lost')),
	interest text not null default '',
	notes text not null default '',
	next_follow_up date,
	last_activity_at timestamptz not null default now(),
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create unique index if not exists customers_phone on customers(business_id, phone_key) where phone_key <> '';
create unique index if not exists customers_email on customers(business_id, email) where email <> '';
create index if not exists customers_business on customers(business_id, last_activity_at desc);

create table if not exists customer_events (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	customer_id uuid not null references customers(id) on delete cascade,
	kind text not null, -- lead, inquiry, visit_booked, visit_completed, visit_cancelled, deposit, order, note, stage, created
	title text not null,
	detail text not null default '',
	ref_table text not null default '',
	ref_id uuid,
	at timestamptz not null default now()
);
create index if not exists customer_events_customer on customer_events(customer_id, at desc);
-- One event per source row and kind, so backfills and re-runs never duplicate.
create unique index if not exists customer_events_ref on customer_events(ref_table, ref_id, kind) where ref_id is not null;

create or replace function journey_phone_key(phone text) returns text language sql immutable as $$
	select case when length(regexp_replace(coalesce(phone, ''), '\D', '', 'g')) >= 9
		then right(regexp_replace(phone, '\D', '', 'g'), 9) else '' end
$$;

-- journey_stage_rank, journey_touch and the journey_from_* trigger functions live in db/configurable.sql
-- (customer stages are data there: business_stages). The triggers below call them.

-- The journey_* triggers are created in db/configurable.sql, after the functions they call.

-- Telegram (journey phase 2): each business connects its own bot (token
-- encrypted with SECRETS_KEY); AIReceptionist's telegram worker answers
-- chats, links buyers who share their number, follows up quiet buyers and
-- sends visit reminders.
alter table businesses add column if not exists telegram_bot_token text not null default '';
alter table businesses add column if not exists telegram_bot_username text not null default '';
alter table customers add column if not exists telegram_chat_id bigint;
alter table customers add column if not exists last_follow_up_at timestamptz;

create table if not exists telegram_chats (
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint not null,
	first_name text not null default '',
	username text not null default '',
	source text not null default 'telegram', -- from t.me/<bot>?start=<source>
	customer_id uuid references customers(id) on delete set null,
	started_at timestamptz not null default now(),
	last_message_at timestamptz not null default now(),
	primary key (business_id, chat_id)
);

create table if not exists telegram_messages (
	id bigserial primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint not null,
	role text not null check (role in ('user', 'assistant', 'team')),
	text text not null,
	at timestamptz not null default now()
);
create index if not exists telegram_messages_chat on telegram_messages(business_id, chat_id, at desc);

-- Visit reminders already sent (one per appointment).
create table if not exists telegram_reminders (
	appointment_id uuid primary key references appointments(id) on delete cascade,
	sent_at timestamptz not null default now()
);

insert into skills (key, industry_id, category, title, description, ai_instruction, content_label, content_example, default_enabled, status, sort_order) values
('gen_telegram_followup', null, 'Follow-up', 'Follow up quiet buyers on Telegram',
 'Buyers who chatted with your Telegram bot and shared their number get a friendly follow-up when they go quiet (2 days without activity), at most every 3 days. Write the message; {name}, {interest} and {business} are filled in.',
 'Telegram follow-ups are sent by the system, not during calls.',
 'Follow-up message',
 'Hi {name}, this is {business}. Are you still interested in {interest}? I am happy to answer any question or arrange a site visit for you.',
 false, 'available', 810),
('gen_visit_reminders', null, 'Follow-up', 'Visit reminders on Telegram',
 'Buyers linked to your Telegram bot get a reminder the day before their visit or appointment.',
 'Visit reminders are sent by the system, not during calls.',
 '', '', true, 'available', 820)
on conflict (key) do update set
	industry_id = excluded.industry_id, category = excluded.category, title = excluded.title,
	description = excluded.description, ai_instruction = excluded.ai_instruction,
	content_label = excluded.content_label, content_example = excluded.content_example,
	default_enabled = excluded.default_enabled, status = excluded.status, sort_order = excluded.sort_order;

-- Sales persona: what each agent is for (sales agent by default), how hard
-- it sells, and the next step it works toward. The receptionist reads these.
alter table agents add column if not exists agent_role text not null default 'sales'
	check (agent_role in ('sales', 'receptionist', 'support'));
alter table agents add column if not exists sales_style text not null default 'consultative'
	check (sales_style in ('consultative', 'assertive'));
alter table agents add column if not exists sales_goal text not null default 'visit'
	check (sales_goal in ('visit', 'callback', 'deposit'));

-- Backfill: replay existing rows oldest first (events are unique per row, so
-- a re-run adds nothing new).
do $$
declare r record;
begin
	for r in
		select 'lead' as t, id, created_at from leads
		union all select 'inquiry', id, created_at from catalog_inquiries
		union all select 'appointment', id, created_at from appointments
		union all select 'deposit', id, created_at from item_bookings
		union all select 'order', id, created_at from item_orders
		order by created_at
	loop
		if r.t = 'lead' then
			perform journey_touch(l.business_id, l.name, l.phone, l.email, 'engaged', 'lead',
				case when l.notes = 'Left on the AI presentation' then 'Asked for a call back after the AI presentation'
				     else 'Left a message for the team' end, l.interest, 'leads', l.id, l.created_at, l.interest)
			from leads l where l.id = r.id;
		elsif r.t = 'inquiry' then
			perform journey_touch(q.business_id, q.client_name, q.client_phone, q.client_email, 'engaged', 'inquiry',
				'Asked about ' || coalesce(i.title, 'a listing'), q.message, 'catalog_inquiries', q.id, q.created_at, i.title)
			from catalog_inquiries q left join catalog_items i on i.id = q.item_id where q.id = r.id;
		elsif r.t = 'appointment' then
			perform journey_touch(a.business_id, a.customer_name, a.customer_phone, a.customer_email, 'visit_booked', 'visit_booked',
				'Booked ' || coalesce(nullif(a.service_name, ''), nullif(a.interest, ''), 'a visit'),
				'For ' || to_char(a.scheduled_at at time zone b.timezone, 'Dy DD Mon YYYY, HH24:MI') || ' · booked by ' || a.source,
				'appointments', a.id, a.created_at, coalesce(nullif(a.interest, ''), a.service_name))
			from appointments a join businesses b on b.id = a.business_id where a.id = r.id;
			perform journey_touch(a.business_id, a.customer_name, a.customer_phone, a.customer_email,
				case when a.status = 'completed' then 'visited' end,
				case when a.status = 'completed' then 'visit_completed' else 'visit_cancelled' end,
				case when a.status = 'completed' then 'Visit completed: ' else 'Visit cancelled: ' end
					|| coalesce(nullif(a.service_name, ''), nullif(a.interest, ''), 'a visit'),
				'', 'appointments', a.id, greatest(a.scheduled_at, a.created_at))
			from appointments a where a.id = r.id and a.status in ('completed', 'cancelled');
		elsif r.t = 'deposit' then
			perform journey_touch(d.business_id, d.client_name, d.client_phone, d.client_email, 'reserved', 'deposit',
				'Paid a reservation deposit for ' || coalesce(i.title, 'a listing'),
				to_char(d.deposit_amount, 'FM999,999,999,990.00'), 'item_bookings', d.id, d.created_at, i.title)
			from item_bookings d left join catalog_items i on i.id = d.item_id where d.id = r.id;
		else
			perform journey_touch(o.business_id, o.buyer_name, o.buyer_phone, o.buyer_email, 'reserved', 'order',
				'Ordered ' || coalesce(i.title, 'an item'),
				to_char(o.purchase_price, 'FM999,999,999,990.00'), 'item_orders', o.id, o.created_at, i.title)
			from item_orders o left join catalog_items i on i.id = o.item_id where o.id = r.id;
		end if;
	end loop;
end $$;

commit;
