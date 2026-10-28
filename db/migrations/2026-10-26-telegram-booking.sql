-- Allow 'telegram' as a source for appointments booked conversationally via Telegram bots.
begin;

alter table appointments drop constraint if exists appointments_source_check;
alter table appointments add constraint appointments_source_check check (source in ('form', 'voice', 'dashboard', 'portal', 'phone', 'telegram'));

commit;
