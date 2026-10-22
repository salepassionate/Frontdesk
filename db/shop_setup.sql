-- Shop setup: the shop-type template a business started from, the setup wizard's
-- progress, and imports of products from a public Telegram channel
-- (docs/FRAGRANCE_SALES.md). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/shop_setup.sql
-- New databases load it automatically (docker-compose.yml, after catalog_schema.sql).

begin;

-- Which template the owner picked (src/constants/shop-templates.ts) and when they
-- finished or skipped the setup wizard (null = show "Finish setting up your shop").
alter table businesses add column if not exists shop_template text not null default '';
alter table businesses add column if not exists setup_completed_at timestamptz;

-- One "Import from Telegram channel" run: read the channel's public posts
-- (t.me/s/<channel>), let the AI turn them into product drafts, the owner reviews,
-- then the chosen drafts become catalog items with sizes and photos.
--   status: reading → analyzing → ready → applied | failed
-- draft: {products: [{title, brand, type, inspired_by, family[], top_notes, heart_notes, base_notes,
--          concentration, gender, occasions[], description, sizes: [{label, price}], photos: [url],
--          post_ids: [int], ai_notes: bool}]}  (ai_notes = notes suggested from general knowledge, to check)
create table if not exists channel_imports (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	channel text not null,
	status text not null default 'reading' check (status in ('reading', 'analyzing', 'ready', 'applied', 'failed')),
	message text not null default '',
	posts_read int not null default 0,
	draft jsonb,
	created_items int not null default 0,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists channel_imports_business on channel_imports(business_id, created_at desc);

commit;
