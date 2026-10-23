-- Sales rules and after-sale care (docs/FRAGRANCE_SALES.md): bargaining limits, product
-- highlights, promotions, delivery updates and satisfaction ratings. Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/sales_rules.sql
-- New databases load it automatically (docker-compose.yml, after staff.sql).
--
-- Prices stay the database's job: promotion prices come from sales_variant_price(),
-- totals from sales_order_totals(), and a discount the AI offers goes through
-- sales_order_set_discount(), which enforces the owner's limit.

begin;

-- ---------------------------------------------------------------------------
-- Shop rules
-- ---------------------------------------------------------------------------
--   discount_mode  never      the AI never lowers a price; it offers smaller sizes or alternatives
--                  ask_team   a buyer asking for a discount is handed to the team
--                  up_to      the AI may give up to max_discount_pct off an order, only when asked
-- review_after_days: days after delivery the AI asks for a 1–5 rating (0 = never).
alter table businesses add column if not exists discount_mode text not null default 'never'
	check (discount_mode in ('never', 'ask_team', 'up_to'));
alter table businesses add column if not exists max_discount_pct numeric(5,2) not null default 0
	check (max_discount_pct between 0 and 50);
alter table businesses add column if not exists review_after_days int not null default 2
	check (review_after_days between 0 and 30);

-- What the shop wants to push, honestly: the AI mentions it only when the product fits.
alter table catalog_items add column if not exists highlight text not null default ''
	check (highlight in ('', 'bestseller', 'new', 'staff_pick', 'clearance'));

-- ---------------------------------------------------------------------------
-- Promotions: percent off chosen products (or everything), between two dates,
-- optionally only from a minimum quantity ("2 or more bottles: 10% off").
-- ---------------------------------------------------------------------------
create table if not exists promotions (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null check (name <> ''),
	percent numeric(5,2) not null check (percent > 0 and percent <= 90),
	item_ids uuid[] not null default '{}',     -- empty = every product
	min_quantity int not null default 1 check (min_quantity between 1 and 100),
	starts_at timestamptz not null default now(),
	ends_at timestamptz,
	is_active boolean not null default true,
	created_at timestamptz not null default now(),
	check (ends_at is null or ends_at > starts_at)
);
create index if not exists promotions_business on promotions(business_id);

-- Order lines remember the list price and the promotion that lowered it.
alter table sales_order_items add column if not exists list_price numeric(12,2);
alter table sales_order_items add column if not exists promo_name text not null default '';

-- An order-level discount (bargaining), and delivery progress.
alter table sales_orders add column if not exists discount_pct numeric(5,2) not null default 0;
alter table sales_orders add column if not exists discount_amount numeric(12,2) not null default 0;
alter table sales_orders add column if not exists discount_reason text not null default '';
alter table sales_orders add column if not exists delivered_at timestamptz;
alter table sales_orders drop constraint if exists sales_orders_status_check;
alter table sales_orders add constraint sales_orders_status_check check (status in
	('draft', 'awaiting_payment', 'pending_review', 'approved', 'out_for_delivery', 'ready_for_pickup',
	 'rejected', 'fulfilled', 'cancelled'));

-- Satisfaction: asked once per delivered order, answered with 1–5 stars.
create table if not exists order_reviews (
	order_id uuid primary key references sales_orders(id) on delete cascade,
	business_id uuid not null references businesses(id) on delete cascade,
	rating int check (rating between 1 and 5),
	comment text not null default '',
	asked_at timestamptz not null default now(),
	answered_at timestamptz
);
create index if not exists order_reviews_business on order_reviews(business_id, answered_at desc);

-- ---------------------------------------------------------------------------
-- Prices and totals
-- ---------------------------------------------------------------------------

-- The price of one unit of a size for a quantity, with the best running promotion.
-- db/modules.sql replaces this (wholesale tiers); keep both in step.
create or replace function sales_variant_price(p_variant uuid, p_quantity int default 1)
returns table (price numeric, list_price numeric, promo_name text) language sql stable as $$
	select round(v.price * (1 - coalesce(best.percent, 0) / 100), 2), v.price, coalesce(best.name, '')
	from catalog_variants v
	left join lateral (
		select p.percent, p.name from promotions p
		where p.business_id = v.business_id and p.is_active and p.starts_at <= now()
		  and (p.ends_at is null or p.ends_at > now()) and p_quantity >= p.min_quantity
		  and (cardinality(p.item_ids) = 0 or v.item_id = any(p.item_ids))
		order by p.percent desc limit 1
	) best on true
	where v.id = p_variant
$$;

-- Recompute an order's subtotal, discount, delivery fee and total from its lines.
-- db/modules.sql replaces this (gift wrapping); keep both in step.
create or replace function sales_order_totals(p_order uuid) returns sales_orders language plpgsql as $$
declare
	o sales_orders;
	sub numeric;
	off numeric;
begin
	select coalesce(sum(line_total), 0) into sub from sales_order_items where order_id = p_order;
	select * into o from sales_orders where id = p_order;
	off := round(sub * o.discount_pct / 100, 2);
	update sales_orders set subtotal = sub, discount_amount = off,
		delivery_fee = sales_delivery_fee(business_id, sub - off, delivery_method),
		total = sub - off + sales_delivery_fee(business_id, sub - off, delivery_method), updated_at = now()
	where id = p_order returning * into o;
	return o;
end $$;

-- The AI offers a discount on a draft order. Enforces the shop's rule; returns the
-- percent applied (lowered to the shop's maximum). Raises 'discount_not_allowed' or 'order_not_draft'.
create or replace function sales_order_set_discount(p_order uuid, p_business uuid, p_pct numeric, p_reason text)
returns numeric language plpgsql as $$
declare
	b businesses;
	pct numeric;
begin
	select * into b from businesses where id = p_business;
	if b.discount_mode <> 'up_to' or b.max_discount_pct <= 0 then raise exception 'discount_not_allowed'; end if;
	if not exists (select 1 from sales_orders where id = p_order and business_id = p_business and status = 'draft') then
		raise exception 'order_not_draft';
	end if;
	pct := least(greatest(coalesce(p_pct, 0), 0), b.max_discount_pct);
	update sales_orders set discount_pct = pct, discount_reason = left(coalesce(p_reason, ''), 200) where id = p_order;
	perform sales_order_totals(p_order);
	insert into sales_order_events (order_id, kind, title, detail, actor)
	values (p_order, 'discount', 'Discount ' || pct || '% offered', coalesce(p_reason, ''), 'ai');
	return pct;
end $$;

-- The buyer pressed Confirm on a draft: prices (with promotions) re-read, stock re-checked.
create or replace function sales_order_confirm(p_order uuid, p_business uuid) returns text
language plpgsql as $$
declare
	o sales_orders;
	line record;
	next_status text;
begin
	select * into o from sales_orders where id = p_order and business_id = p_business for update;
	if not found then raise exception 'order_not_found'; end if;
	if o.status <> 'draft' then raise exception 'order_not_draft:%', o.status; end if;
	for line in
		select l.id, l.title, l.variant_label, l.quantity, l.variant_id, v.stock, v.is_active, i.status as item_status
		from sales_order_items l
		left join catalog_variants v on v.id = l.variant_id
		left join catalog_items i on i.id = l.item_id
		where l.order_id = p_order
	loop
		if line.variant_id is null or not line.is_active or line.item_status is distinct from 'active' then
			raise exception 'unavailable:% %', line.title, line.variant_label;
		end if;
		if line.stock < line.quantity then
			raise exception 'out_of_stock:% %', line.title, line.variant_label;
		end if;
		update sales_order_items l set unit_price = p.price, list_price = p.list_price, promo_name = p.promo_name,
			line_total = p.price * line.quantity
		from sales_variant_price(line.variant_id, line.quantity) p where l.id = line.id;
	end loop;
	-- A discount offered earlier is re-checked against today's rule.
	update sales_orders s set discount_pct = least(s.discount_pct, case when b.discount_mode = 'up_to' then b.max_discount_pct else 0 end)
	from businesses b where b.id = s.business_id and s.id = p_order;
	perform sales_order_totals(p_order);
	-- Template placeholders (09XX XXX XXX) are not real instructions yet: nothing to pay upfront then.
	next_status := case when exists (select 1 from businesses where id = p_business and payment_flow = 'screenshot'
	                                  and payment_instructions <> '' and payment_instructions !~ 'XX')
	                    then 'awaiting_payment' else 'pending_review' end;
	update sales_orders set status = next_status, confirmed_at = now(), updated_at = now() where id = p_order;
	insert into sales_order_events (order_id, kind, title, actor) values (p_order, 'confirmed', 'Buyer confirmed the order', 'buyer');
	return next_status;
end $$;

-- Delivery progress after approval: approved → out_for_delivery / ready_for_pickup → fulfilled
-- (approved → fulfilled directly is fine too). Returns the new status; raises 'order_not_found'
-- or 'bad_transition:<current>'.
create or replace function sales_order_advance(p_order uuid, p_business uuid, p_status text, p_actor text)
returns text language plpgsql as $$
declare
	o sales_orders;
begin
	select * into o from sales_orders where id = p_order and business_id = p_business for update;
	if not found then raise exception 'order_not_found'; end if;
	if not ((o.status = 'approved' and p_status in ('out_for_delivery', 'ready_for_pickup', 'fulfilled'))
	     or (o.status in ('out_for_delivery', 'ready_for_pickup') and p_status = 'fulfilled')) then
		raise exception 'bad_transition:%', o.status;
	end if;
	update sales_orders set status = p_status, updated_at = now(),
		delivered_at = case when p_status = 'fulfilled' then now() else delivered_at end
	where id = p_order;
	insert into sales_order_events (order_id, kind, title, actor) values (p_order, p_status,
		case p_status when 'out_for_delivery' then 'Out for delivery' when 'ready_for_pickup' then 'Ready for pickup'
		              else 'Delivered / picked up' end, p_actor);
	return p_status;
end $$;

commit;
