-- Staff and human takeover (docs/FRAGRANCE_SALES.md). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/staff.sql
-- New databases load it automatically (docker-compose.yml, after shop_setup.sql).

begin;

-- ---------------------------------------------------------------------------
-- Staff: people who work in a business besides its owner
-- ---------------------------------------------------------------------------
--   manager  everything except billing, the Telegram bot token and staff management
--   sales    inbox, customers, pipeline, leads; sees the catalog and orders, but no payment
--            screenshots, no order approval, no settings
-- The owner is businesses.owner_id (role 'owner', no row needed). A staff member belongs
-- to one business. telegram_chat_id: their own Telegram account, linked by sending
-- "/staff <code>" to the shop's bot, for alerts and for answering customers by reply.
create table if not exists business_members (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	user_id uuid not null references users(id) on delete cascade,
	role text not null check (role in ('manager', 'sales')),
	telegram_chat_id bigint,
	telegram_link_code text not null default '',
	is_active boolean not null default true,
	created_at timestamptz not null default now(),
	unique (user_id)
);
create index if not exists business_members_business on business_members(business_id);

-- Invitations by email: the link /invite/<token> lets the person set a password and join.
create table if not exists staff_invites (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	email citext not null,
	full_name text not null default '',
	role text not null check (role in ('manager', 'sales')),
	token_hash text not null unique,          -- sha256 of the token in the link
	invited_by uuid references users(id) on delete set null,
	expires_at timestamptz not null default now() + interval '7 days',
	accepted_at timestamptz,
	created_at timestamptz not null default now()
);
create index if not exists staff_invites_business on staff_invites(business_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Human takeover of a Telegram chat
-- ---------------------------------------------------------------------------
-- While handled_by is set and ai_paused_until is in the future, the AI does not answer:
-- the customer's messages go to the person handling the chat (dashboard Inbox, or their
-- Telegram — they answer with Telegram's "reply"). Every team message pushes
-- ai_paused_until forward; when it passes, the AI takes the chat back.
alter table businesses add column if not exists takeover_hours int not null default 4
	check (takeover_hours between 1 and 72);
do $$ begin
	if to_regclass('telegram_chats') is not null then
		alter table telegram_chats add column if not exists handled_by uuid references users(id) on delete set null;
		alter table telegram_chats add column if not exists ai_paused_until timestamptz;
		alter table telegram_chats add column if not exists unread int not null default 0;
	end if;
end $$;

-- Customer messages forwarded to a team member's Telegram: when they reply to one,
-- the bot knows which customer the answer is for.
create table if not exists telegram_relays (
	business_id uuid not null references businesses(id) on delete cascade,
	staff_chat_id bigint not null,          -- the team member's chat with the bot
	message_id bigint not null,             -- the forwarded message in that chat
	customer_chat_id bigint not null,
	created_at timestamptz not null default now(),
	primary key (business_id, staff_chat_id, message_id)
);

-- Owner of a team message (who answered), for the inbox and the audit trail.
do $$ begin
	if to_regclass('telegram_messages') is not null then
		alter table telegram_messages add column if not exists sent_by uuid references users(id) on delete set null;
	end if;
end $$;

commit;
