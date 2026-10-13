-- Stripe → Chapa, for databases created before 2026-10-13 (new databases get
-- this from db/schema.sql). Keeps existing data. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-13-chapa.sql

begin;

alter table businesses drop column stripe_publishable_key;
alter table businesses rename column stripe_secret_key to chapa_secret_key;
-- The old Stripe secret is useless to Chapa.
update businesses set chapa_secret_key = '';
alter table businesses alter column currency set default 'ETB';

alter table subscriptions drop column stripe_customer_id;
alter table subscriptions rename column stripe_subscription_id to payment_ref;

alter table payments rename column stripe_payment_intent_id to payment_ref;
alter table payments alter column currency set default 'ETB';

alter table item_bookings rename column stripe_payment_intent_id to payment_ref;
alter index item_bookings_payment_intent rename to item_bookings_payment_ref;

alter table item_orders rename column stripe_payment_intent_id to payment_ref;

create table chapa_checkouts (
	tx_ref text primary key,
	business_id uuid not null references businesses(id) on delete cascade,
	payee text not null check (payee in ('platform', 'business')),
	kind text not null check (kind in ('deposit', 'purchase', 'appointment', 'plan', 'website')),
	amount numeric(12,2) not null check (amount > 0),
	currency text not null check (currency in ('ETB', 'USD')),
	details jsonb not null default '{}',
	return_path text not null default '/',
	status text not null default 'pending' check (status in ('pending', 'paid')),
	created_at timestamptz not null default now(),
	paid_at timestamptz
);

commit;
