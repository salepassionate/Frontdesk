-- Owner channel (src/lib/owner-agent.ts, the dashboard's floating AI assistant):
-- confirmations it waits for before touching anything, and the audit trail of
-- everything it did. For databases created before 2026-10-26. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-26-owner-channel.sql
begin;

-- One sensitive action the assistant drafted (e.g. a product edit) that waits for
-- the owner's decision. Nothing is changed until it is approved; executing runs the
-- same validation as the catalog editor (src/lib/catalog.ts parseItem).
create table if not exists pending_actions (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	created_by uuid not null references users(id) on delete cascade,
	tool text not null,
	title text not null default '',
	summary text not null default '',
	args jsonb not null default '{}',
	status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'executed', 'failed')),
	result jsonb,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);
create index if not exists pending_actions_business on pending_actions(business_id, status, created_at desc);

-- What the assistant did: one row per chat turn and per executed or rejected action.
create table if not exists audit_log (
	id bigint generated always as identity primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	user_id uuid references users(id) on delete set null,
	source text not null default 'dot' check (source in ('dot', 'approve', 'reject')),
	tool text not null default '',
	summary text not null default '',
	detail jsonb not null default '{}',
	created_at timestamptz not null default now()
);
create index if not exists audit_log_business on audit_log(business_id, created_at desc);

commit;
