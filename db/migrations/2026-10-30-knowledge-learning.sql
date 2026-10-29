-- Tracks when the cross-customer knowledge-learning job (AIReceptionist
-- receptionist/knowledge_learning.py) last ran for this business, so it runs at most once a day
-- during the worker's own idle polling rather than a separate scheduler. For databases created
-- before 2026-10-30. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-30-knowledge-learning.sql
begin;

alter table businesses add column if not exists knowledge_learned_at timestamptz;

commit;
