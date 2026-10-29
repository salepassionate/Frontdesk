-- Things that used to be fixed in code and are now data an owner (or the platform admin) can change
-- (docs/FRAGRANCE_SALES.md › Configurable). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/configurable.sql
-- New databases load it automatically (docker-compose.yml, last). It also holds the customer-journey
-- functions (formerly in journey.sql and sales.sql), so each function has one definition.

begin;

-- ===========================================================================
-- 1. Product fields: owner-defined fields, hiding standard ones, how the AI uses them
-- ===========================================================================
-- ai_use: filter (the AI may narrow a search by it) | match (scored against what the buyer wants)
--         | describe (told to the buyer when asked) | hidden (never shown to the AI)
-- headline: shown next to the product's name wherever the AI names it ("Bleu Horizon (Maison Azure; Original designer)")
-- ai_template: how a headline value reads, e.g. "inspired by {value} (not the original)"
-- open_values: values that match every filter (e.g. Gender "Unisex")
-- enabled: a business row with the same key as a standard field and enabled = false hides that field
alter table attribute_definitions add column if not exists headline boolean not null default false;
alter table attribute_definitions add column if not exists ai_template text not null default '';
alter table attribute_definitions add column if not exists open_values text[] not null default '{}';
alter table attribute_definitions add column if not exists enabled boolean not null default true;

update attribute_definitions set headline = true
	where industry_id = 'fragrance' and business_id is null and key in ('brand', 'type', 'inspired_by');
update attribute_definitions set ai_template = 'inspired by {value} (not the original)'
	where industry_id = 'fragrance' and business_id is null and key = 'inspired_by';
update attribute_definitions set open_values = '{Unisex}'
	where industry_id = 'fragrance' and business_id is null and key = 'gender';

-- A starting set for general shops (an owner adds or hides fields in Settings › Product fields).
insert into attribute_definitions (industry_id, key, label, label_am, kind, options, help, ai_use, headline, sort_order) values
('retail', 'brand', 'Brand', 'ብራንድ', 'text', '[]', 'The maker or brand', 'match', true, 10),
('retail', 'material', 'Material', 'ቁሳቁስ', 'text', '[]', 'What it is made of', 'match', false, 20),
('retail', 'color', 'Colour', 'ቀለም', 'text', '[]', 'Main colours', 'match', false, 30),
('retail', 'warranty', 'Warranty', 'ዋስትና', 'text', '[]', 'e.g. 1 year', 'describe', false, 40)
on conflict (industry_id, key) where business_id is null do nothing;

-- The fields a business really has: its industry's standard fields, overridden or extended by its own rows.
create or replace function business_attributes(p_business uuid, p_include_disabled boolean default false)
returns setof attribute_definitions language sql stable as $$
	select x.* from (
		select distinct on (d.key) d.*
		from attribute_definitions d join businesses b on b.id = p_business
		where d.business_id = p_business or (d.business_id is null and d.industry_id = b.industry_id)
		order by d.key, (d.business_id is not null) desc
	) x
	where x.enabled or p_include_disabled
	order by x.sort_order, x.label
$$;

-- ===========================================================================
-- 2. Which chat the business gets, and which tools a skill switches on
-- ===========================================================================
create table if not exists industry_modes (
	industry_id text primary key,
	chat_mode text not null check (chat_mode in ('shop', 'listings'))
);
insert into industry_modes (industry_id, chat_mode) values
	('fragrance', 'shop'), ('retail', 'shop'), ('real_estate', 'listings'), ('legal', 'listings'), ('medical', 'listings'),
	('auto_dealership', 'listings'), ('salon_spa', 'listings'), ('fitness', 'listings'), ('education', 'listings'),
	('home_services', 'listings'), ('insurance', 'listings'), ('hospitality', 'listings'), ('other', 'listings')
on conflict (industry_id) do nothing;
-- auto = the industry's mode, or "shop" when the business sells things in sizes.
alter table businesses add column if not exists chat_mode text not null default 'auto' check (chat_mode in ('auto', 'shop', 'listings'));

-- The shop tools (code) a skill turns on when the owner switches it on. A tool no skill mentions is always on.
alter table skills add column if not exists enables_tools text[] not null default '{}';
update skills set enables_tools = '{search_products,get_product_details,compare_products,find_alternatives}' where key = 'frag_recommend';
update skills set enables_tools = '{send_product_photos}' where key = 'frag_photos';
update skills set enables_tools = '{add_to_order,remove_from_order,prepare_order,get_order_status,notify_when_available,offer_discount}' where key = 'frag_orders';
update skills set enables_tools = '{request_human}' where key = 'frag_human';

-- ===========================================================================
-- 3. Order flow
-- ===========================================================================
--   screenshot   the buyer is asked to pay and send a screenshot, the team verifies it (needs payment instructions)
--   on_delivery  nothing to pay upfront: the team reviews the order and the buyer pays on delivery / pickup
alter table businesses add column if not exists payment_flow text not null default 'screenshot' check (payment_flow in ('screenshot', 'on_delivery'));

-- ===========================================================================
-- 4. Customer stages per industry / business, and the events that move a customer between them
-- ===========================================================================
-- Events: lead, inquiry, visit_booked, visit_done, deposit_paid, order_placed, order_confirmed, order_approved, order_delivered
-- A business with its own rows uses only those; otherwise its industry's set; otherwise the '*' set.
create table if not exists journey_stages (
	id uuid primary key default gen_random_uuid(),
	business_id uuid references businesses(id) on delete cascade,
	industry_id text,
	key text not null check (key ~ '^[a-z][a-z0-9_]{1,30}$'),
	label text not null,
	label_am text not null default '',
	sort_order int not null,
	kind text not null default 'open' check (kind in ('open', 'won', 'lost')),
	on_events text[] not null default '{}',
	check ((business_id is null) <> (industry_id is null))
);
create unique index if not exists journey_stages_std on journey_stages(industry_id, key) where business_id is null;
create unique index if not exists journey_stages_biz on journey_stages(business_id, key) where business_id is not null;

insert into journey_stages (industry_id, key, label, label_am, sort_order, kind, on_events) values
('*', 'new', 'New', 'አዲስ', 10, 'open', '{}'),
('*', 'engaged', 'Engaged', 'ተነጋግሯል', 20, 'open', '{lead,inquiry}'),
('*', 'visit_booked', 'Visit booked', 'ጉብኝት ተይዟል', 30, 'open', '{visit_booked}'),
('*', 'visited', 'Visited', 'ጎብኝቷል', 40, 'open', '{visit_done}'),
('*', 'reserved', 'Reserved', 'ተይዟል', 50, 'open', '{deposit_paid,order_placed}'),
('*', 'paying', 'Paying', 'በክፍያ ላይ', 60, 'open', '{order_confirmed}'),
('*', 'handed_over', 'Handed over', 'ተረክቧል', 70, 'won', '{order_approved,order_delivered}'),
('*', 'lost', 'Lost', 'ጠፍቷል', 80, 'lost', '{}'),
('fragrance', 'new', 'New', 'አዲስ', 10, 'open', '{}'),
('fragrance', 'engaged', 'Interested', 'ፍላጎት አለው', 20, 'open', '{lead,inquiry}'),
('fragrance', 'ordered', 'Ordered', 'አዟል', 30, 'open', '{order_placed,order_confirmed}'),
('fragrance', 'paid', 'Paid', 'ከፍሏል', 40, 'open', '{order_approved}'),
('fragrance', 'delivered', 'Delivered', 'ደርሶታል', 50, 'won', '{order_delivered}'),
('fragrance', 'lost', 'Lost', 'ጠፍቷል', 60, 'lost', '{}'),
('retail', 'new', 'New', 'አዲስ', 10, 'open', '{}'),
('retail', 'engaged', 'Interested', 'ፍላጎት አለው', 20, 'open', '{lead,inquiry}'),
('retail', 'ordered', 'Ordered', 'አዟል', 30, 'open', '{order_placed,order_confirmed}'),
('retail', 'paid', 'Paid', 'ከፍሏል', 40, 'open', '{order_approved}'),
('retail', 'delivered', 'Delivered', 'ደርሶታል', 50, 'won', '{order_delivered}'),
('retail', 'lost', 'Lost', 'ጠፍቷል', 60, 'lost', '{}')
on conflict (industry_id, key) where business_id is null do nothing;

create or replace function business_stages(p_business uuid) returns setof journey_stages language sql stable as $$
	select * from (
		select s.* from journey_stages s where s.business_id = p_business
		union all
		select s.* from journey_stages s
		where s.business_id is null
		  and not exists (select 1 from journey_stages o where o.business_id = p_business)
		  and s.industry_id = coalesce(
				(select b.industry_id from businesses b
				 where b.id = p_business and exists (select 1 from journey_stages x where x.business_id is null and x.industry_id = b.industry_id)),
				'*')
	) all_stages order by sort_order
$$;

-- The stage an event moves a customer into: the furthest stage that lists the event.
create or replace function journey_stage_for(p_business uuid, p_event text) returns text language sql stable as $$
	select s.key from business_stages(p_business) s where p_event = any(s.on_events) order by s.sort_order desc limit 1
$$;

drop function if exists journey_stage_rank(text);
create or replace function journey_stage_rank(p_business uuid, p_stage text) returns int language sql stable as $$
	select s.sort_order from business_stages(p_business) s where s.key = p_stage
$$;

-- Stages are now data (business_stages), so the old fixed list is no longer enforced here; the API checks them.
alter table customers drop constraint if exists customers_stage_check;

-- Existing perfume-shop customers move to the shop stages.
update customers c set stage = case c.stage
		when 'visit_booked' then 'engaged' when 'visited' then 'engaged' when 'reserved' then 'ordered'
		when 'paying' then 'ordered' when 'handed_over' then 'paid' else c.stage end
	from businesses b where b.id = c.business_id and b.industry_id in ('fragrance', 'retail')
	  and not exists (select 1 from journey_stages o where o.business_id = b.id)
	  and c.stage in ('visit_booked', 'visited', 'reserved', 'paying', 'handed_over');

-- Find or create the buyer's card, fill missing contact details, move the stage forward (never back; a
-- buyer in a "lost" stage who comes back is reopened) and add one timeline event. p_stage is a stage key
-- or an event name (see above); something that is neither leaves the stage alone. Returns the card id,
-- or null without phone/email.
create or replace function journey_touch(
	p_business uuid, p_name text, p_phone text, p_email text, p_stage text,
	p_kind text, p_title text, p_detail text, p_ref_table text, p_ref_id uuid, p_at timestamptz, p_interest text default ''
) returns uuid language plpgsql as $$
declare
	k text := journey_phone_key(p_phone);
	mail text := lower(trim(coalesce(p_email, '')));
	cid uuid;
	src text := coalesce(nullif(current_setting('frontdesk.source', true), ''), '');
	target text;
begin
	if k = '' and mail = '' then return null; end if;
	if p_stage is not null then
		select s.key into target from business_stages(p_business) s where s.key = p_stage;
		if target is null then target := journey_stage_for(p_business, p_stage); end if;
	end if;
	select id into cid from customers
		where business_id = p_business and ((k <> '' and phone_key = k) or (mail <> '' and email = mail::citext))
		order by (k <> '' and phone_key = k) desc, created_at limit 1;
	if cid is null then
		insert into customers (business_id, name, phone, phone_key, email, source, stage, interest, last_activity_at, created_at)
		values (p_business, coalesce(trim(p_name), ''), case when k <> '' then trim(p_phone) else '' end, k,
		        case when mail <> '' and not exists (select 1 from customers where business_id = p_business and email = mail::citext)
		             then mail else '' end,
		        left(src, 40), coalesce(target, (select s.key from business_stages(p_business) s order by s.sort_order limit 1), 'new'),
		        left(coalesce(p_interest, ''), 300), p_at, p_at)
		returning id into cid;
	else
		update customers c set
			name = case when c.name = '' or c.name = 'Caller' then coalesce(nullif(trim(p_name), ''), c.name) else c.name end,
			phone = case when c.phone_key = '' and k <> '' and not exists
				(select 1 from customers o where o.business_id = p_business and o.phone_key = k) then trim(p_phone) else c.phone end,
			phone_key = case when c.phone_key = '' and k <> '' and not exists
				(select 1 from customers o where o.business_id = p_business and o.phone_key = k) then k else c.phone_key end,
			email = case when c.email = '' and mail <> '' and not exists
				(select 1 from customers o where o.business_id = p_business and o.email = mail::citext) then mail::citext else c.email end,
			source = case when c.source = '' then left(src, 40) else c.source end,
			interest = case when c.interest = '' then left(coalesce(p_interest, ''), 300) else c.interest end,
			stage = case
				when target is null then c.stage
				when coalesce((select s.kind from business_stages(p_business) s where s.key = c.stage), 'open') = 'lost' then target
				when coalesce(journey_stage_rank(p_business, target), 0) > coalesce(journey_stage_rank(p_business, c.stage), -1) then target
				else c.stage end,
			last_activity_at = greatest(c.last_activity_at, p_at),
			updated_at = now()
		where c.id = cid;
	end if;
	insert into customer_events (business_id, customer_id, kind, title, detail, ref_table, ref_id, at)
	values (p_business, cid, p_kind, p_title, coalesce(p_detail, ''), coalesce(p_ref_table, ''), p_ref_id, p_at)
	on conflict (ref_table, ref_id, kind) where ref_id is not null do nothing;
	return cid;
end $$;

create or replace function journey_from_lead() returns trigger language plpgsql as $$
begin
	perform journey_touch(new.business_id, new.name, new.phone, new.email, 'lead', 'lead',
		case when new.notes = 'Left on the AI presentation' then 'Asked for a call back after the AI presentation'
		     else 'Left a message for the team' end,
		new.interest, 'leads', new.id, new.created_at, new.interest);
	return new;
end $$;

create or replace function journey_from_inquiry() returns trigger language plpgsql as $$
declare title text;
begin
	select i.title into title from catalog_items i where i.id = new.item_id;
	perform journey_touch(new.business_id, new.client_name, new.client_phone, new.client_email, 'inquiry', 'inquiry',
		'Asked about ' || coalesce(title, 'a listing'), new.message, 'catalog_inquiries', new.id, new.created_at, title);
	return new;
end $$;

create or replace function journey_from_appointment() returns trigger language plpgsql as $$
declare
	zone text;
	label text := coalesce(nullif(new.service_name, ''), nullif(new.interest, ''), 'a visit');
begin
	select timezone into zone from businesses where id = new.business_id;
	if tg_op = 'INSERT' then
		perform journey_touch(new.business_id, new.customer_name, new.customer_phone, new.customer_email, 'visit_booked',
			'visit_booked', 'Booked ' || label,
			'For ' || to_char(new.scheduled_at at time zone coalesce(zone, 'UTC'), 'Dy DD Mon YYYY, HH24:MI') || ' · booked by ' || new.source,
			'appointments', new.id, new.created_at, coalesce(nullif(new.interest, ''), new.service_name));
	elsif new.status is distinct from old.status and new.status in ('completed', 'cancelled') then
		perform journey_touch(new.business_id, new.customer_name, new.customer_phone, new.customer_email,
			case when new.status = 'completed' then 'visit_done' end,
			case when new.status = 'completed' then 'visit_completed' else 'visit_cancelled' end,
			case when new.status = 'completed' then 'Visit completed: ' else 'Visit cancelled: ' end || label,
			'', 'appointments', new.id, now());
	end if;
	return new;
end $$;

create or replace function journey_from_deposit() returns trigger language plpgsql as $$
declare title text; money text;
begin
	select i.title, b.currency into title, money from catalog_items i join businesses b on b.id = i.business_id where i.id = new.item_id;
	perform journey_touch(new.business_id, new.client_name, new.client_phone, new.client_email, 'deposit_paid', 'deposit',
		'Paid a reservation deposit for ' || coalesce(title, 'a listing'),
		to_char(new.deposit_amount, 'FM999,999,999,990.00') || ' ' || coalesce(money, ''), 'item_bookings', new.id, new.created_at, title);
	return new;
end $$;

create or replace function journey_from_order() returns trigger language plpgsql as $$
declare title text; money text;
begin
	select i.title, b.currency into title, money from catalog_items i join businesses b on b.id = i.business_id where i.id = new.item_id;
	perform journey_touch(new.business_id, new.buyer_name, new.buyer_phone, new.buyer_email, 'order_placed', 'order',
		'Ordered ' || coalesce(title, 'an item'),
		to_char(new.purchase_price, 'FM999,999,999,990.00') || ' ' || coalesce(money, ''), 'item_orders', new.id, new.created_at, title);
	return new;
end $$;

-- The triggers that feed the customer journey (created here, after the functions they call).
drop trigger if exists journey_lead on leads;
create trigger journey_lead after insert on leads for each row execute function journey_from_lead();
drop trigger if exists journey_inquiry on catalog_inquiries;
create trigger journey_inquiry after insert on catalog_inquiries for each row execute function journey_from_inquiry();
drop trigger if exists journey_appointment on appointments;
create trigger journey_appointment after insert or update of status on appointments for each row execute function journey_from_appointment();
drop trigger if exists journey_deposit on item_bookings;
create trigger journey_deposit after insert on item_bookings for each row execute function journey_from_deposit();
drop trigger if exists journey_order on item_orders;
create trigger journey_order after insert on item_orders for each row execute function journey_from_order();

-- Confirmed, approved and delivered chat orders show on the buyer's Pipeline card.
create or replace function journey_from_sales_order() returns trigger language plpgsql as $$
declare
	cid uuid;
	event text;
begin
	if new.status = old.status or new.status not in ('awaiting_payment', 'pending_review', 'approved', 'fulfilled') then return new; end if;
	event := case new.status when 'approved' then 'order_approved' when 'fulfilled' then 'order_delivered' else 'order_confirmed' end;
	cid := journey_touch(new.business_id, new.customer_name, new.customer_phone, '', event,
		case event when 'order_approved' then 'order_approved' when 'order_delivered' then 'order_delivered' else 'order' end,
		case event when 'order_approved' then 'Order ' || new.order_number || ' approved'
		           when 'order_delivered' then 'Order ' || new.order_number || ' delivered'
		           else 'Placed order ' || new.order_number || ' on Telegram' end,
		to_char(new.total, 'FM999,999,999,990.00') || ' ' || new.currency, 'sales_orders', new.id, now());
	if cid is not null and new.customer_id is null then
		update sales_orders set customer_id = cid where id = new.id;
		if new.telegram_chat_id is not null then
			update customers set telegram_chat_id = coalesce(telegram_chat_id, new.telegram_chat_id) where id = cid;
		end if;
	end if;
	return new;
end $$;
drop trigger if exists journey_sales_order on sales_orders;
create trigger journey_sales_order after update of status on sales_orders for each row execute function journey_from_sales_order();

-- ===========================================================================
-- 5. Languages, currency names and the bot's own messages
-- ===========================================================================
create table if not exists languages (
	code text primary key,
	name text not null,
	native_name text not null,
	script text not null default 'latin'
);
insert into languages (code, name, native_name, script) values
	('am', 'Amharic', 'አማርኛ', 'ethiopic'), ('en', 'English', 'English', 'latin'), ('om', 'Oromo', 'Afaan Oromoo', 'latin'),
	('ti', 'Tigrinya', 'ትግርኛ', 'ethiopic'), ('ar', 'Arabic', 'العربية', 'arabic'), ('fr', 'French', 'Français', 'latin'),
	('sw', 'Swahili', 'Kiswahili', 'latin'), ('so', 'Somali', 'Soomaali', 'latin')
on conflict (code) do nothing;

-- The languages the shop's bot offers to buyers (the first is the default before a buyer writes).
alter table businesses add column if not exists languages text[] not null default '{am,en}';
-- How the currency reads in each language, e.g. {"am": "ብር"}; missing = the currency code.
alter table businesses add column if not exists currency_names jsonb not null default '{}';
update businesses set currency_names = '{"am": "ብር"}' where currency = 'ETB' and currency_names = '{}';
alter table businesses drop constraint if exists businesses_chat_language_check;
alter table businesses drop constraint if exists businesses_owner_language_check;
do $$ begin
	if to_regclass('telegram_chats') is not null then
		alter table telegram_chats drop constraint if exists telegram_chats_language_check;
	end if;
end $$;

-- Every message the bot (and the dashboard, when it messages a buyer) writes itself, per language.
-- business_id null = the platform's default (kept in step with AIReceptionist receptionist/shop_texts.py);
-- a business row replaces it for that shop. ai_generated = written by "Translate with AI", to be checked.
create table if not exists bot_messages (
	id bigserial primary key,
	business_id uuid references businesses(id) on delete cascade,
	key text not null,
	lang text not null,
	text text not null,
	ai_generated boolean not null default false,
	updated_at timestamptz not null default now()
);
create unique index if not exists bot_messages_default on bot_messages(key, lang) where business_id is null;
create unique index if not exists bot_messages_business on bot_messages(business_id, key, lang) where business_id is not null;

-- ===========================================================================
-- 6. The shop's AI: which agent answers on Telegram, model, key, tuning
-- ===========================================================================
alter table agents add column if not exists llm_model text not null default '';
alter table agents add column if not exists llm_fallbacks text[] not null default '{}';
alter table agents add column if not exists temperature numeric(3,2) check (temperature is null or temperature between 0 and 1);
-- The shop's own AI key, encrypted with SECRETS_KEY. Empty = the platform's key.
alter table businesses add column if not exists ai_api_key text not null default '';
-- Which provider ai_api_key belongs to, and (for 'openai') which endpoint — 'gemini' (Google AI
-- Studio) or 'openai' (OpenAI itself, or any OpenAI-compatible endpoint: Groq, DeepSeek,
-- Together, a local Ollama). Only takes effect once the shop also has its own ai_api_key.
alter table businesses add column if not exists ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'openai'));
alter table businesses add column if not exists ai_base_url text not null default '';
alter table businesses add column if not exists chat_agent_id uuid references agents(id) on delete set null;
-- When the cross-customer knowledge-learning job (AIReceptionist receptionist/knowledge_learning.py)
-- last ran for this business — at most once a day, during the worker's own idle polling.
alter table businesses add column if not exists knowledge_learned_at timestamptz;
-- Per-shop tuning of the bot (history_turns, max_results, max_quantity, max_album, memory_after, assist_per_day);
-- missing keys use bot.defaults below.
alter table businesses add column if not exists bot_settings jsonb not null default '{}';

insert into system_settings (key, value) values
	('llm.default_model', '"gemini-3.5-flash-lite"'),
	('llm.fallback_models', '["gemini-3.1-flash-lite", "gemini-flash-latest"]'),
	('llm.models', '["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.1-pro-preview"]'),
	('llm.provider', '"gemini"'),
	('llm.base_url', '""'),
	('bot.defaults', '{"history_turns": 16, "max_results": 3, "max_quantity": 10, "max_album": 6, "memory_after": 20, "assist_per_day": 200}')
on conflict (key) do nothing;

-- AI assistant calls in the dashboard ("write a description from the photo"), counted with the rest of the usage.
alter table ai_usage_daily add column if not exists assist_calls int not null default 0;
create or replace function ai_usage_assist(p_business uuid, p_input bigint, p_output bigint) returns void language sql as $$
	insert into ai_usage_daily (business_id, day, model_calls, input_tokens, output_tokens, assist_calls)
	values (p_business, current_date, 1, p_input, p_output, 1)
	on conflict (business_id, day) do update set
		model_calls = ai_usage_daily.model_calls + 1,
		input_tokens = ai_usage_daily.input_tokens + excluded.input_tokens,
		output_tokens = ai_usage_daily.output_tokens + excluded.output_tokens,
		assist_calls = ai_usage_daily.assist_calls + 1
$$;

commit;
