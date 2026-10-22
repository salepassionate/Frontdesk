-- Chat sales: products sold in sizes with stock, orders the AI prepares in a
-- Telegram chat, payment screenshots and the owner's approval
-- (docs/FRAGRANCE_SALES.md). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/sales.sql
-- New databases load it automatically (docker-compose.yml, after journey.sql).
--
-- The AI never writes prices or stock: it asks for products and sizes, and
-- the code and these functions read prices and check stock. Confirming,
-- approving and rejecting go through the functions below so the dashboard
-- and the owner's Telegram buttons follow exactly the same rules.

begin;

-- ---------------------------------------------------------------------------
-- Fragrance shops, and "place an order" as a sales goal
-- ---------------------------------------------------------------------------

alter table businesses drop constraint if exists businesses_industry_id_check;
alter table businesses add constraint businesses_industry_id_check check (industry_id in (
	'real_estate', 'legal', 'medical', 'auto_dealership', 'salon_spa', 'fitness',
	'education', 'home_services', 'insurance', 'hospitality', 'retail', 'fragrance', 'other'));

alter table agents drop constraint if exists agents_sales_goal_check;
alter table agents add constraint agents_sales_goal_check check (sales_goal in ('visit', 'callback', 'deposit', 'order'));

-- How the shop takes chat orders. The owner links their own Telegram account
-- (sends "/owner <code>" to the shop's bot) to get orders with Approve / Reject buttons.
alter table businesses add column if not exists delivery_fee numeric(12,2) not null default 0;
alter table businesses add column if not exists free_delivery_over numeric(12,2);
alter table businesses add column if not exists payment_instructions text not null default '';
alter table businesses add column if not exists telegram_owner_chat_id bigint;
alter table businesses add column if not exists telegram_owner_code text not null default '';
-- Telegram language: the buyer's language is detected per chat (telegram_chats.language);
-- chat_language is the shop's default before it is known, owner_language is for the owner's alerts.
alter table businesses add column if not exists chat_language text not null default 'am' check (chat_language in ('am', 'en'));
alter table businesses add column if not exists owner_language text not null default 'am' check (owner_language in ('am', 'en'));
do $$ begin
	if to_regclass('telegram_chats') is not null then
		alter table telegram_chats add column if not exists language text check (language in ('am', 'en'));
	end if;
end $$;

-- ---------------------------------------------------------------------------
-- Sizes, prices and stock
-- ---------------------------------------------------------------------------

-- One sellable size of a catalog item (e.g. "100 ml EDP"). An item with
-- variants is sold only through them; its own price is the "from" price.
create table if not exists catalog_variants (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	item_id uuid not null references catalog_items(id) on delete cascade,
	label text not null check (label <> ''),
	sku text not null default '',
	price numeric(12,2) not null check (price >= 0),
	stock int not null default 0 check (stock >= 0),
	is_active boolean not null default true,
	sort_order int not null default 0,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists catalog_variants_item on catalog_variants(item_id, sort_order);
create index if not exists catalog_variants_business on catalog_variants(business_id);

-- Every stock change, with why it happened.
create table if not exists inventory_movements (
	id bigserial primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	variant_id uuid not null references catalog_variants(id) on delete cascade,
	change int not null,
	reason text not null check (reason in ('restock', 'sale', 'adjustment')),
	order_id uuid,
	note text not null default '',
	at timestamptz not null default now()
);
create index if not exists inventory_movements_variant on inventory_movements(variant_id, at desc);

-- ---------------------------------------------------------------------------
-- Orders prepared in chat
-- ---------------------------------------------------------------------------
--   draft            the AI showed the summary; the buyer has not pressed Confirm
--   awaiting_payment confirmed; the buyer was asked to pay and send a screenshot
--   pending_review   payment screenshot received (or nothing to pay upfront): the owner checks it
--   approved         the owner verified it; stock was taken
--   rejected         the owner turned it down (the buyer is told)
--   fulfilled        delivered / picked up
--   cancelled        the buyer or the team cancelled it
create table if not exists sales_orders (
	id uuid primary key default gen_random_uuid(),
	order_number text not null unique default ('S' || lpad((floor(random() * 1000000))::text, 6, '0')),
	business_id uuid not null references businesses(id) on delete cascade,
	customer_id uuid references customers(id) on delete set null,
	channel text not null default 'telegram' check (channel in ('telegram', 'web', 'phone', 'manual')),
	telegram_chat_id bigint,
	status text not null default 'draft' check (status in
		('draft', 'awaiting_payment', 'pending_review', 'approved', 'rejected', 'fulfilled', 'cancelled')),
	customer_name text not null default '',
	customer_phone text not null default '',
	delivery_method text not null default 'delivery' check (delivery_method in ('delivery', 'pickup')),
	delivery_address text not null default '',
	delivery_notes text not null default '',
	payment_method text not null default '',
	subtotal numeric(12,2) not null default 0,
	delivery_fee numeric(12,2) not null default 0,
	total numeric(12,2) not null default 0,
	currency text not null default 'ETB',
	review_note text not null default '',
	confirmed_at timestamptz,
	reviewed_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists sales_orders_business on sales_orders(business_id, created_at desc);
-- One open draft per chat: a new summary replaces the old one.
create unique index if not exists sales_orders_one_draft on sales_orders(business_id, telegram_chat_id) where status = 'draft';

-- Lines keep the name, size and price at the time of the order.
create table if not exists sales_order_items (
	id uuid primary key default gen_random_uuid(),
	order_id uuid not null references sales_orders(id) on delete cascade,
	item_id uuid references catalog_items(id) on delete set null,
	variant_id uuid references catalog_variants(id) on delete set null,
	title text not null,
	variant_label text not null default '',
	quantity int not null check (quantity between 1 and 50),
	unit_price numeric(12,2) not null check (unit_price >= 0),
	line_total numeric(12,2) not null
);
create index if not exists sales_order_items_order on sales_order_items(order_id);

-- Screenshots the buyer sent. Evidence for the owner to check, not proof of
-- payment. Stored outside the public uploads folder (frontdesk/private/).
create table if not exists payment_proofs (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	order_id uuid not null references sales_orders(id) on delete cascade,
	file_name text not null,
	telegram_file_id text not null default '',
	created_at timestamptz not null default now()
);
create index if not exists payment_proofs_order on payment_proofs(order_id, created_at desc);

-- Audit trail of every order change (who: ai, buyer, owner_telegram, dashboard).
create table if not exists sales_order_events (
	id bigserial primary key,
	order_id uuid not null references sales_orders(id) on delete cascade,
	kind text not null,
	title text not null,
	detail text not null default '',
	actor text not null default '',
	at timestamptz not null default now()
);
create index if not exists sales_order_events_order on sales_order_events(order_id, at);

-- ---------------------------------------------------------------------------
-- The rules (used by the Telegram worker and the dashboard)
-- ---------------------------------------------------------------------------

-- Delivery fee for a subtotal under the shop's settings.
create or replace function sales_delivery_fee(p_business uuid, p_subtotal numeric, p_method text) returns numeric
language sql stable as $$
	select case when p_method = 'pickup' then 0
	            when b.free_delivery_over is not null and p_subtotal >= b.free_delivery_over then 0
	            else b.delivery_fee end
	from businesses b where b.id = p_business
$$;

-- The buyer pressed Confirm on a draft. Prices are re-read and stock is
-- re-checked (not reserved). Returns the new status; raises
-- 'order_not_found', 'order_not_draft:<status>', 'out_of_stock:<line>' or 'unavailable:<line>'.
create or replace function sales_order_confirm(p_order uuid, p_business uuid) returns text
language plpgsql as $$
declare
	o sales_orders;
	line record;
	sub numeric := 0;
	next_status text;
begin
	select * into o from sales_orders where id = p_order and business_id = p_business for update;
	if not found then raise exception 'order_not_found'; end if;
	if o.status <> 'draft' then raise exception 'order_not_draft:%', o.status; end if;
	for line in
		select l.id, l.title, l.variant_label, l.quantity, v.price, v.stock, v.is_active, i.status as item_status
		from sales_order_items l
		left join catalog_variants v on v.id = l.variant_id
		left join catalog_items i on i.id = l.item_id
		where l.order_id = p_order
	loop
		if line.price is null or not line.is_active or line.item_status is distinct from 'active' then
			raise exception 'unavailable:% %', line.title, line.variant_label;
		end if;
		if line.stock < line.quantity then
			raise exception 'out_of_stock:% %', line.title, line.variant_label;
		end if;
		update sales_order_items set unit_price = line.price, line_total = line.price * line.quantity where id = line.id;
		sub := sub + line.price * line.quantity;
	end loop;
	-- Template placeholders (09XX XXX XXX) are not real instructions yet: nothing to pay upfront then.
	next_status := case when exists (select 1 from businesses where id = p_business and payment_instructions <> '' and payment_instructions !~ 'XX')
	                    then 'awaiting_payment' else 'pending_review' end;
	update sales_orders set status = next_status, subtotal = sub,
		delivery_fee = sales_delivery_fee(p_business, sub, o.delivery_method),
		total = sub + sales_delivery_fee(p_business, sub, o.delivery_method),
		confirmed_at = now(), updated_at = now()
	where id = p_order;
	insert into sales_order_events (order_id, kind, title, actor) values (p_order, 'confirmed', 'Buyer confirmed the order', 'buyer');
	return next_status;
end $$;

-- The owner approves (stock is taken, all or nothing) or rejects an order.
-- Returns the new status; raises 'order_not_found', 'order_not_reviewable:<status>' or 'out_of_stock:<line>'.
create or replace function sales_order_review(p_order uuid, p_business uuid, p_approve boolean, p_actor text, p_note text default '')
returns text language plpgsql as $$
declare
	o sales_orders;
	line record;
begin
	select * into o from sales_orders where id = p_order and business_id = p_business for update;
	if not found then raise exception 'order_not_found'; end if;
	if o.status not in ('awaiting_payment', 'pending_review') then
		raise exception 'order_not_reviewable:%', o.status;
	end if;
	if p_approve then
		for line in
			select l.variant_id, l.title, l.variant_label, l.quantity, v.stock
			from sales_order_items l join catalog_variants v on v.id = l.variant_id
			where l.order_id = p_order order by l.variant_id
			for update of v
		loop
			if line.stock < line.quantity then
				raise exception 'out_of_stock:% %', line.title, line.variant_label;
			end if;
			update catalog_variants set stock = stock - line.quantity, updated_at = now() where id = line.variant_id;
			insert into inventory_movements (business_id, variant_id, change, reason, order_id, note)
			values (p_business, line.variant_id, -line.quantity, 'sale', p_order, 'Order ' || o.order_number);
		end loop;
	end if;
	update sales_orders set status = case when p_approve then 'approved' else 'rejected' end,
		review_note = coalesce(p_note, ''), reviewed_at = now(), updated_at = now()
	where id = p_order;
	insert into sales_order_events (order_id, kind, title, detail, actor)
	values (p_order, case when p_approve then 'approved' else 'rejected' end,
	        case when p_approve then 'Order approved' else 'Order rejected' end, coalesce(p_note, ''), p_actor);
	return case when p_approve then 'approved' else 'rejected' end;
end $$;

-- Confirmed and approved orders show on the buyer's Pipeline card.
create or replace function journey_from_sales_order() returns trigger language plpgsql as $$
declare
	cid uuid;
begin
	if new.status = old.status or new.status not in ('awaiting_payment', 'pending_review', 'approved') then return new; end if;
	cid := journey_touch(new.business_id, new.customer_name, new.customer_phone, '',
		case when new.status = 'approved' then 'handed_over' else 'paying' end,
		case when new.status = 'approved' then 'order_approved' else 'order' end,
		case when new.status = 'approved' then 'Order ' || new.order_number || ' approved'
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

commit;
