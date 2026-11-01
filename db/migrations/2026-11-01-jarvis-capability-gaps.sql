-- Logs what Jarvis's owner tools couldn't cover (receptionist/owner/agent.py's
-- report_capability_gap tool), so registry growth is driven by what owners actually ask for
-- instead of guesswork. For databases created before 2026-11-01. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-11-01-jarvis-capability-gaps.sql
begin;

create table if not exists jarvis_capability_gaps (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  request_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists jarvis_capability_gaps_business_id_idx
  on jarvis_capability_gaps (business_id, created_at desc);

commit;
