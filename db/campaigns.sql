-- Campaigns with consent (docs/FRAGRANCE_SALES.md): marketing only to buyers who said yes,
-- an easy "stop", a frequency cap, back-in-stock alerts the buyer asked for, and refill
-- reminders. Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/campaigns.sql
-- New databases load it automatically (docker-compose.yml, after sales_rules.sql).
-- The Telegram worker sends everything (AIReceptionist receptionist/telegram_campaigns.py).

begin;

-- ---------------------------------------------------------------------------
-- Consent, per Telegram chat
-- ---------------------------------------------------------------------------
--   unknown  never asked (no marketing)      yes  agreed (🔔 button)      no  declined or said "stop"
-- The bot asks once, at a natural moment (after an order, after a good rating).
-- blocked_at: the buyer blocked the bot (Telegram 403) — treated as "no".
do $$ begin
	if to_regclass('telegram_chats') is not null then
		alter table telegram_chats add column if not exists marketing_consent text not null default 'unknown'
			check (marketing_consent in ('unknown', 'yes', 'no'));
		alter table telegram_chats add column if not exists consent_at timestamptz;
		alter table telegram_chats add column if not exists consent_asked_at timestamptz;
		alter table telegram_chats add column if not exists blocked_at timestamptz;
		alter table telegram_chats add column if not exists last_marketing_at timestamptz;
	end if;
end $$;

-- marketing_gap_days: at most one marketing message per buyer per this many days.
-- refill_after_days: days after delivery to ask "running low?" (0 = off).
alter table businesses add column if not exists marketing_gap_days int not null default 3 check (marketing_gap_days between 1 and 30);
alter table businesses add column if not exists refill_after_days int not null default 0 check (refill_after_days between 0 and 365);

-- ---------------------------------------------------------------------------
-- Campaigns the owner writes and launches
-- ---------------------------------------------------------------------------
--   audience  all       every buyer who said yes
--             taste     buyers whose remembered likes / interests match the featured products
--             bought    buyers who bought one of the featured products before
-- status: draft → scheduled (scheduled_at; "send now" = now()) → sending → sent | cancelled
create table if not exists campaigns (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	name text not null check (name <> ''),
	text_en text not null default '',
	text_am text not null default '',
	item_ids uuid[] not null default '{}',      -- featured products; the first one's photo is attached
	audience text not null default 'all' check (audience in ('all', 'taste', 'bought')),
	status text not null default 'draft' check (status in ('draft', 'scheduled', 'sending', 'sent', 'cancelled')),
	scheduled_at timestamptz,
	sent_at timestamptz,
	created_by uuid references users(id) on delete set null,
	created_at timestamptz not null default now(),
	check (text_en <> '' or text_am <> '')
);
create index if not exists campaigns_business on campaigns(business_id, created_at desc);
create index if not exists campaigns_due on campaigns(status, scheduled_at) where status = 'scheduled';

-- Every marketing message sent: campaigns, back-in-stock alerts and refill reminders.
create table if not exists marketing_messages (
	id bigserial primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint not null,
	kind text not null check (kind in ('campaign', 'back_in_stock', 'refill')),
	ref_id uuid not null,                        -- campaign id, stock alert id or order id
	status text not null default 'sent' check (status in ('sent', 'failed', 'blocked')),
	error text not null default '',
	sent_at timestamptz not null default now(),
	unique (kind, ref_id, chat_id)
);
create index if not exists marketing_messages_business on marketing_messages(business_id, sent_at desc);

-- "Tell me when it's back": the buyer asked, so this is consent for that one message.
create table if not exists stock_alerts (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint not null,
	item_id uuid not null references catalog_items(id) on delete cascade,
	variant_id uuid references catalog_variants(id) on delete cascade,  -- null = any size
	created_at timestamptz not null default now(),
	notified_at timestamptz
);
create unique index if not exists stock_alerts_once on stock_alerts(business_id, chat_id, item_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'))
	where notified_at is null;

-- ---------------------------------------------------------------------------
-- Who a campaign goes to (the dashboard's preview and the worker use the same rule)
-- ---------------------------------------------------------------------------
-- Consented, not blocked, and not messaged within the shop's marketing gap.
create or replace function campaign_audience(p_campaign uuid)
returns table (chat_id bigint, language text, first_name text) language sql stable as $$
	with c as (select * from campaigns where id = p_campaign),
	b as (select bz.* from businesses bz join c on c.business_id = bz.id),
	featured as (
		select i.id, lower(i.title) as title,
		       lower(coalesce((select string_agg(d->>'value', ' ') from jsonb_array_elements(i.details) d
		                       where d->>'key' in ('Family', 'Top notes', 'Heart notes', 'Base notes', 'Inspired by')), '')) as words
		from catalog_items i join c on i.id = any(c.item_ids)
	)
	select t.chat_id, coalesce(t.language, b.chat_language), t.first_name
	from telegram_chats t join c on c.business_id = t.business_id cross join b
	where t.marketing_consent = 'yes' and t.blocked_at is null
	  and (t.last_marketing_at is null or t.last_marketing_at < now() - make_interval(days => b.marketing_gap_days))
	  and not exists (select 1 from marketing_messages m where m.kind = 'campaign' and m.ref_id = c.id and m.chat_id = t.chat_id)
	  and (
		c.audience = 'all'
		or (c.audience = 'bought' and exists (
			select 1 from sales_orders o join sales_order_items l on l.order_id = o.id
			where o.business_id = c.business_id and o.telegram_chat_id = t.chat_id
			  and o.status in ('approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled')
			  -- by name too: a product deleted and added again gets a new id, its old order lines keep the title
			  and (l.item_id = any(c.item_ids) or lower(l.title) in (select f.title from featured f))))
		or (c.audience = 'taste' and exists (
			select 1 from customer_memories m
			cross join lateral (
				select lower(v) as v from jsonb_array_elements_text(coalesce(m.profile->'likes', '[]') || coalesce(m.profile->'interested_in', '[]')) v
			) said
			join featured f on length(said.v) >= 3 and (f.words like '%' || said.v || '%' or f.title like '%' || said.v || '%'
			                                           or said.v like '%' || f.title || '%')
			where m.business_id = c.business_id and m.chat_id = t.chat_id))
	  )
$$;

commit;
