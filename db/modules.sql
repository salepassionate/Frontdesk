-- Optional shop modules (docs/FRAGRANCE_SALES.md): oils by measure, samples, gift wrapping,
-- branches, wholesale price tiers and custom blends. A shop switches each one on in
-- Settings › Modules (businesses.modules); the AI only gets a module's tools and rules when
-- it is on. Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/modules.sql
-- New databases load it automatically (docker-compose.yml, after usage.sql).

begin;

-- measured_oils | samples | gift_wrap | branches | wholesale | custom_blends
alter table businesses add column if not exists modules text[] not null default '{}';
alter table businesses add column if not exists gift_wrap_fee numeric(12,2) not null default 0 check (gift_wrap_fee >= 0);

-- ---------------------------------------------------------------------------
-- Oils by measure and samples
-- ---------------------------------------------------------------------------
-- unit: 'bottle' (price per bottle, quantity = bottles) or 'ml' / 'tola' / 'gram' (price per
-- unit, quantity = how many units, stock counted in units). min/max_quantity bound one order line.
-- is_sample: a small "try it" size (decant, 3–5 ml) the AI offers to buyers who hesitate.
alter table catalog_variants add column if not exists unit text not null default 'bottle'
	check (unit in ('bottle', 'ml', 'tola', 'gram'));
alter table catalog_variants add column if not exists min_quantity int not null default 1 check (min_quantity >= 1);
alter table catalog_variants add column if not exists max_quantity int not null default 10 check (max_quantity >= 1);
alter table catalog_variants add column if not exists is_sample boolean not null default false;
-- Order lines can now hold amounts like 30 ml.
alter table sales_order_items drop constraint if exists sales_order_items_quantity_check;
alter table sales_order_items add constraint sales_order_items_quantity_check check (quantity between 1 and 1000);
alter table sales_order_items add column if not exists unit text not null default 'bottle';

-- ---------------------------------------------------------------------------
-- Wholesale: a lower price per unit from a quantity ("10+ bottles: 1,500 each")
-- ---------------------------------------------------------------------------
create table if not exists catalog_variant_tiers (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	variant_id uuid not null references catalog_variants(id) on delete cascade,
	min_quantity int not null check (min_quantity >= 2),
	price numeric(12,2) not null check (price >= 0),
	unique (variant_id, min_quantity)
);

-- The price of one unit for a quantity: the wholesale tier for that quantity (when the shop
-- uses wholesale), then the best running promotion on top. Replaces db/sales_rules.sql's version.
create or replace function sales_variant_price(p_variant uuid, p_quantity int default 1)
returns table (price numeric, list_price numeric, promo_name text) language sql stable as $$
	select round(coalesce(tier.price, v.price) * (1 - coalesce(best.percent, 0) / 100), 2), v.price,
	       coalesce(best.name, case when tier.price is not null then 'Wholesale price' end, '')
	from catalog_variants v
	join businesses b on b.id = v.business_id
	left join lateral (
		select t.price from catalog_variant_tiers t
		where t.variant_id = v.id and t.min_quantity <= p_quantity and 'wholesale' = any(b.modules)
		order by t.min_quantity desc limit 1
	) tier on true
	left join lateral (
		select p.percent, p.name from promotions p
		where p.business_id = v.business_id and p.is_active and p.starts_at <= now()
		  and (p.ends_at is null or p.ends_at > now()) and p_quantity >= p.min_quantity
		  and (cardinality(p.item_ids) = 0 or v.item_id = any(p.item_ids))
		order by p.percent desc limit 1
	) best on true
	where v.id = p_variant
$$;

-- ---------------------------------------------------------------------------
-- Branches (pickup locations)
-- ---------------------------------------------------------------------------
create table if not exists branches (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null check (name <> ''),
	address text not null default '',
	phone text not null default '',
	hours text not null default '',            -- as the owner writes it, e.g. "Mon–Sat 9:00–20:00"
	map_url text not null default '',
	is_active boolean not null default true,
	sort_order int not null default 0
);
create index if not exists branches_business on branches(business_id, sort_order);

-- ---------------------------------------------------------------------------
-- Gift wrapping and pickup branch on orders
-- ---------------------------------------------------------------------------
alter table sales_orders add column if not exists gift_wrap boolean not null default false;
alter table sales_orders add column if not exists gift_note text not null default '';
alter table sales_orders add column if not exists gift_wrap_fee numeric(12,2) not null default 0;
alter table sales_orders add column if not exists pickup_branch_id uuid references branches(id) on delete set null;

-- Totals now include gift wrapping (replaces db/sales_rules.sql's version).
create or replace function sales_order_totals(p_order uuid) returns sales_orders language plpgsql as $$
declare
	o sales_orders;
	sub numeric;
	off numeric;
	wrap numeric;
begin
	select coalesce(sum(line_total), 0) into sub from sales_order_items where order_id = p_order;
	select * into o from sales_orders where id = p_order;
	off := round(sub * o.discount_pct / 100, 2);
	select case when o.gift_wrap and 'gift_wrap' = any(b.modules) then b.gift_wrap_fee else 0 end into wrap
	from businesses b where b.id = o.business_id;
	update sales_orders set subtotal = sub, discount_amount = off, gift_wrap_fee = wrap,
		delivery_fee = sales_delivery_fee(business_id, sub - off, delivery_method),
		total = sub - off + wrap + sales_delivery_fee(business_id, sub - off, delivery_method), updated_at = now()
	where id = p_order returning * into o;
	return o;
end $$;

-- ---------------------------------------------------------------------------
-- Custom blends: the AI collects the request, the team quotes
-- ---------------------------------------------------------------------------
create table if not exists custom_requests (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint,
	customer_name text not null default '',
	customer_phone text not null default '',
	description text not null,                -- what they want: notes, strength, occasion, inspiration
	size text not null default '',
	budget text not null default '',
	status text not null default 'new' check (status in ('new', 'quoted', 'accepted', 'declined', 'done')),
	quote_price numeric(12,2),
	team_note text not null default '',
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists custom_requests_business on custom_requests(business_id, created_at desc);

commit;
