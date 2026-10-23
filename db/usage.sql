-- AI usage per business per day (docs/FRAGRANCE_SALES.md): what the AI salesperson did
-- and what it cost in model tokens, for the shop's results page and for pricing plans.
-- Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/usage.sql
-- New databases load it automatically (docker-compose.yml, after campaigns.sql).
-- Written by the Telegram worker (AIReceptionist receptionist/usage.py).

begin;

create table if not exists ai_usage_daily (
	business_id uuid not null references businesses(id) on delete cascade,
	day date not null,
	ai_replies int not null default 0,          -- answers the AI sent to buyers
	model_calls int not null default 0,         -- every call to the language model (replies, retries, memory, rewrites)
	input_tokens bigint not null default 0,
	output_tokens bigint not null default 0,
	memory_updates int not null default 0,
	marketing_sent int not null default 0,      -- campaign, back-in-stock and refill messages
	primary key (business_id, day)
);

-- Add to today's counters (one row per business per day).
create or replace function ai_usage_add(p_business uuid, p_replies int, p_calls int, p_input bigint, p_output bigint,
                                        p_memory int, p_marketing int) returns void language sql as $$
	insert into ai_usage_daily (business_id, day, ai_replies, model_calls, input_tokens, output_tokens, memory_updates, marketing_sent)
	values (p_business, current_date, p_replies, p_calls, p_input, p_output, p_memory, p_marketing)
	on conflict (business_id, day) do update set
		ai_replies = ai_usage_daily.ai_replies + excluded.ai_replies,
		model_calls = ai_usage_daily.model_calls + excluded.model_calls,
		input_tokens = ai_usage_daily.input_tokens + excluded.input_tokens,
		output_tokens = ai_usage_daily.output_tokens + excluded.output_tokens,
		memory_updates = ai_usage_daily.memory_updates + excluded.memory_updates,
		marketing_sent = ai_usage_daily.marketing_sent + excluded.marketing_sent
$$;

commit;
