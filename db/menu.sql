-- The dashboard menu as building blocks.
--
-- The pages themselves live in code (src/components/dashboard/nav.ts: each has a stable key such as
-- 'orders'). Which pages show, in which section and in what order is data:
--   nav_defaults  the platform's choice per industry ('*' = every industry)
--   business_nav  one business's own choice (Settings -> Menu)
-- A page with no row anywhere keeps the code's own place, so a page added later shows up by itself.
-- Hiding a page only removes it from the menu: the URL and links in alerts still work.
-- Run after schema.sql (docker-compose mounts it as 14-menu.sql).

create table if not exists nav_defaults (
	industry_id text not null,
	page_key text not null,
	visible boolean not null default true,
	section text check (section in ('daily', 'grow', 'ai', 'setup')),
	sort_order int,
	primary key (industry_id, page_key)
);

create table if not exists business_nav (
	business_id uuid not null references businesses(id) on delete cascade,
	page_key text not null,
	visible boolean not null default true,
	section text check (section in ('daily', 'grow', 'ai', 'setup')),
	sort_order int,
	primary key (business_id, page_key)
);

-- The effective choice for one business: its own row, else its industry's, else the '*' default.
create or replace function business_menu(p_business uuid)
returns table (page_key text, visible boolean, section text, sort_order int, custom boolean)
language sql stable as $$
	with biz as (select industry_id from businesses where id = p_business),
	keys as (
		select d.page_key from nav_defaults d where d.industry_id in ('*', (select industry_id from biz))
		union select n.page_key from business_nav n where n.business_id = p_business
	)
	select k.page_key,
		coalesce(b.visible, i.visible, a.visible, true),
		coalesce(b.section, i.section, a.section),
		coalesce(b.sort_order, i.sort_order, a.sort_order),
		b.page_key is not null
	from keys k
	left join business_nav b on b.business_id = p_business and b.page_key = k.page_key
	left join nav_defaults i on i.page_key = k.page_key and i.industry_id = (select industry_id from biz)
	left join nav_defaults a on a.page_key = k.page_key and a.industry_id = '*'
$$;

-- Perfume and general shops: the daily work first, and the pages built for appointments, calls and
-- websites out of the way (an owner can switch any of them back on). Results/Analytics, Promotions/
-- Campaigns and Agents/Skills/Knowledge are reached through the hubs insights, marketing and assistant.
-- Re-running this file updates these rows (it does not preserve manual edits to nav_defaults).
insert into nav_defaults (industry_id, page_key, visible, section, sort_order)
select industry, v.page_key, v.visible, v.section, v.sort_order
from (values ('fragrance'), ('retail')) as industries(industry),
(values
	('overview', true, 'daily', 10), ('orders', true, 'daily', 20), ('inbox', true, 'daily', 30),
	('catalog', true, 'daily', 40), ('customers', true, 'daily', 50), ('pipeline', true, 'daily', 60),
	('insights', true, 'grow', 10), ('marketing', true, 'grow', 20), ('leads', true, 'grow', 30),
	('assistant', true, 'ai', 10),
	('results', false, null, null), ('analytics', false, null, null), ('promotions', false, null, null),
	('campaigns', false, null, null), ('agents', false, null, null), ('skills', false, null, null),
	('faqs', false, null, null),
	('team', true, 'setup', 10), ('subscription', true, 'setup', 20), ('notifications', true, 'setup', 30),
	('settings', true, 'setup', 40),
	('conversations', false, null, null), ('appointments', false, null, null), ('services', false, null, null),
	('widget', false, null, null), ('website', false, null, null), ('import', false, null, null),
	('storefront', false, null, null), ('support', false, null, null)
) as v(page_key, visible, section, sort_order)
on conflict (industry_id, page_key) do update
set visible = excluded.visible, section = excluded.section, sort_order = excluded.sort_order;

-- Fragrance-only, v1-launch override: even leaner than the shared shop default above, for a brand-new
-- owner with zero sales history yet. Pipeline (a multi-channel sales funnel board) and Leads (built for
-- AI-captured phone-call leads - this is a Telegram-only shop) don't apply here; Insights and Marketing
-- are empty and meaningless before a shop has real orders, so they stay off until switched back on.
-- 3D Showcase has no row in the shared block above (so it defaults to visible) - it's a nice-to-have demo
-- feature, not something a shop owner needs to see or configure at launch.
insert into nav_defaults (industry_id, page_key, visible, section, sort_order)
values
	('fragrance', 'pipeline', false, null, null),
	('fragrance', 'leads', false, null, null),
	('fragrance', 'insights', false, null, null),
	('fragrance', 'marketing', false, null, null),
	('fragrance', 'showcase', false, null, null)
on conflict (industry_id, page_key) do update
set visible = excluded.visible, section = excluded.section, sort_order = excluded.sort_order;
