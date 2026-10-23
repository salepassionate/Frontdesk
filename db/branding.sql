-- Per-shop branding: {display_name, logo_url, accent (#rrggbb), theme ('dark'|'light'|'system')}.
-- Empty object = the default CallFlow look. Idempotent.
alter table businesses add column if not exists brand jsonb not null default '{}';
