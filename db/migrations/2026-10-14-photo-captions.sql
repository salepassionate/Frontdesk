-- Photo captions for catalog items (the AI narrates them in its photo tour),
-- for databases created before 2026-10-14. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-14-photo-captions.sql
alter table catalog_items add column if not exists photo_captions jsonb not null default '{}';
