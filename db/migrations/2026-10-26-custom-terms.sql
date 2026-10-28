-- Custom business vocabulary / terminology (src/constants/index.ts):
-- Allows business owners to override default industry terms (e.g. Appointments -> Tours, Clients -> Members).
-- Backward-compatible: empty or null values seamlessly fall back to industry defaults.
begin;

alter table businesses add column if not exists custom_terms jsonb not null default '{}'::jsonb;

commit;
