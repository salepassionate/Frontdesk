-- Google OAuth 2.0 and passwordless accounts support:
-- Allows users to authenticate via Google or standard email/password.
begin;

alter table users alter column password_hash drop not null;
alter table users alter column password_hash set default '';
alter table users add column if not exists google_id text unique;
alter table users add column if not exists avatar_url text not null default '';
alter table users add column if not exists auth_provider text not null default 'password';

commit;
