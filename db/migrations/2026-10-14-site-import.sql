-- "Import from website" (src/lib/site-import), for databases created before
-- 2026-10-14. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-14-site-import.sql
begin;
alter table businesses add column if not exists social_links jsonb not null default '{}';
create table if not exists site_imports (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	url text not null,
	status text not null default 'crawling' check (status in ('crawling', 'analyzing', 'ready', 'failed', 'imported')),
	pages_read integer not null default 0,
	message text not null default '',
	crawl jsonb not null default '{}',
	draft jsonb,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists site_imports_business on site_imports(business_id, created_at desc);
commit;
