import { HttpError } from './api-server';
import { query } from './db';

// Server-only. The Results page (docs/FRAGRANCE_SALES.md): what the AI salesperson
// achieved on Telegram over the last 7, 30 or 90 days. Every number is computed in
// SQL here; AI usage comes from ai_usage_daily (db/usage.sql), written by the worker.

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

export function parsePeriod(value: string | null): Period {
  const days = Number(value ?? 30);
  if (!PERIODS.includes(days as Period)) throw new HttpError(400, 'Choose 7, 30 or 90 days.');
  return days as Period;
}

/** Orders the shop accepted: the sale happened. */
const APPROVED = `o.status in ('approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled')`;
/** Orders the buyer said yes to (the funnel's "Ordered"). */
const ORDERED = `o.status not in ('draft', 'cancelled') and o.confirmed_at is not null`;
/** Same rule as the Campaigns page (src/lib/campaigns.ts). */
const CONFIRMED = `o.status not in ('draft', 'cancelled', 'rejected') and o.confirmed_at is not null`;
const SINCE = `now() - make_interval(days => $2)`;
/** Intents that mean a buyer is seriously shopping (customer_memories.intent). */
const SHOPPING_INTENTS = `('comparing', 'gift', 'ready_to_buy', 'budget')`;

/**
 * Buyer messages in the period, each with the first AI answer within 30 minutes
 * and whether it arrived while the shop was closed (business_hours in the shop's
 * time zone; a shop without opening hours is never "closed").
 */
const USER_MESSAGES = `user_messages as (
  select m.chat_id, m.at,
    (select min(r.at) from telegram_messages r
     where r.business_id = m.business_id and r.chat_id = m.chat_id and r.role = 'assistant'
       and r.at >= m.at and r.at <= m.at + interval '30 minutes') as answered_at,
    exists (select 1 from business_hours where business_id = m.business_id) and not exists (
      select 1 from business_hours h
      where h.business_id = m.business_id and h.is_open
        and h.day_of_week = extract(dow from m.at at time zone $3)
        and (m.at at time zone $3)::time >= h.open_time and (m.at at time zone $3)::time < h.close_time) as closed
  from telegram_messages m
  where m.business_id = $1 and m.role = 'user' and m.at > ${SINCE}
)`;

export type Headline = {
  sales: { total: number; orders: number; currency: string };
  conversations: number;
  reply: { median_seconds: number | null; within_minute_pct: number | null; answered: number };
  closed: { chats: number; messages: number };
};

export async function resultsHeadline(businessId: string, days: Period, timezone: string, currency: string): Promise<Headline> {
  const [row] = await query<{
    sales_total: number; sales_orders: number; conversations: number; median_seconds: number | null;
    within_minute: number; answered: number; closed_chats: number; closed_messages: number;
  }>(
    `with ${USER_MESSAGES},
     replies as (select extract(epoch from answered_at - at) as seconds from user_messages where answered_at is not null)
     select
       (select coalesce(sum(o.total), 0)::float from sales_orders o
        where o.business_id = $1 and o.telegram_chat_id is not null and ${APPROVED} and o.confirmed_at > ${SINCE}) as sales_total,
       (select count(*)::int from sales_orders o
        where o.business_id = $1 and o.telegram_chat_id is not null and ${APPROVED} and o.confirmed_at > ${SINCE}) as sales_orders,
       (select count(distinct chat_id)::int from user_messages) as conversations,
       (select percentile_cont(0.5) within group (order by seconds)::float from replies) as median_seconds,
       (select count(*)::int from replies where seconds <= 60) as within_minute,
       (select count(*)::int from replies) as answered,
       (select count(distinct chat_id)::int from user_messages where closed and answered_at is not null) as closed_chats,
       (select count(*)::int from user_messages where closed and answered_at is not null) as closed_messages`,
    [businessId, days, timezone],
  );
  return {
    sales: { total: row.sales_total, orders: row.sales_orders, currency },
    conversations: row.conversations,
    reply: {
      median_seconds: row.median_seconds === null ? null : Math.round(row.median_seconds),
      within_minute_pct: row.answered ? Math.round((row.within_minute / row.answered) * 100) : null,
      answered: row.answered,
    },
    closed: { chats: row.closed_chats, messages: row.closed_messages },
  };
}

/** Funnel over the chats with a buyer message in the period, plus how often a person stepped in. */
async function funnel(businessId: string, days: Period) {
  const [row] = await query<{
    conversations: number; interested: number; ordered: number; approved: number; team_chats: number; alerts: number;
  }>(
    `with chats as (
       select distinct chat_id from telegram_messages where business_id = $1 and role = 'user' and at > ${SINCE}
     )
     select
       (select count(*)::int from chats) as conversations,
       (select count(*)::int from chats c where
          exists (select 1 from customer_memories cm where cm.business_id = $1 and cm.chat_id = c.chat_id and cm.intent in ${SHOPPING_INTENTS})
          or exists (select 1 from sales_orders o where o.business_id = $1 and o.telegram_chat_id = c.chat_id)
          or exists (select 1 from telegram_chats t where t.business_id = $1 and t.chat_id = c.chat_id and t.customer_id is not null)) as interested,
       (select count(*)::int from chats c where exists (
          select 1 from sales_orders o where o.business_id = $1 and o.telegram_chat_id = c.chat_id and ${ORDERED} and o.confirmed_at > ${SINCE})) as ordered,
       (select count(*)::int from chats c where exists (
          select 1 from sales_orders o where o.business_id = $1 and o.telegram_chat_id = c.chat_id and ${APPROVED} and o.confirmed_at > ${SINCE})) as approved,
       (select count(distinct chat_id)::int from telegram_messages where business_id = $1 and role = 'team' and at > ${SINCE}) as team_chats,
       (select count(*)::int from leads where business_id = $1 and interest like 'Needs a person%' and created_at > ${SINCE}) as alerts`,
    [businessId, days],
  );
  return row;
}

async function satisfactionAndCampaigns(businessId: string, days: Period) {
  const [row] = await query<{ rating: number | null; reviews: number; sent: number; campaign_orders: number }>(
    `select
       (select avg(rating)::float from order_reviews where business_id = $1 and rating is not null and answered_at > ${SINCE}) as rating,
       (select count(*)::int from order_reviews where business_id = $1 and rating is not null and answered_at > ${SINCE}) as reviews,
       (select count(*)::int from marketing_messages where business_id = $1 and status = 'sent' and sent_at > ${SINCE}) as sent,
       (select count(*)::int from sales_orders o
        where o.business_id = $1 and ${CONFIRMED} and o.confirmed_at > ${SINCE} and exists (
          select 1 from marketing_messages m where m.business_id = $1 and m.chat_id = o.telegram_chat_id and m.status = 'sent'
            and m.sent_at < o.confirmed_at and m.sent_at >= o.confirmed_at - interval '7 days')) as campaign_orders`,
    [businessId, days],
  );
  return {
    satisfaction: { rating: row.rating === null ? null : Math.round(row.rating * 10) / 10, reviews: row.reviews },
    campaigns: { sent: row.sent, orders: row.campaign_orders },
  };
}

function topProducts(businessId: string, days: Period) {
  return query<{ title: string; quantity: number; revenue: number }>(
    `select i.title, sum(i.quantity)::int as quantity, sum(i.line_total)::float as revenue
     from sales_order_items i join sales_orders o on o.id = i.order_id
     where o.business_id = $1 and o.telegram_chat_id is not null and ${APPROVED} and o.confirmed_at > ${SINCE}
     group by i.title order by revenue desc, quantity desc limit 5`,
    [businessId, days],
  );
}

const INTENT_LABELS: Record<string, string> = {
  exploring: 'Exploring', comparing: 'Comparing', budget: 'Budget-conscious', gift: 'Gift shopping',
  ready_to_buy: 'Ready to buy', returning: 'Returning', complaint: 'Complaint',
};

/** What buyers want: intent_counts summed over the buyers the AI remembered in the period. */
async function intents(businessId: string, days: Period) {
  const rows = await query<{ intent: string; count: number }>(
    `select e.key as intent, sum(case when e.value ~ '^[0-9]+$' then e.value::int else 0 end)::int as count
     from customer_memories cm, jsonb_each_text(cm.intent_counts) e
     where cm.business_id = $1 and cm.updated_at > ${SINCE}
     group by e.key having sum(case when e.value ~ '^[0-9]+$' then e.value::int else 0 end) > 0
     order by count desc`,
    [businessId, days],
  );
  return rows.filter(row => INTENT_LABELS[row.intent]).map(row => ({ ...row, label: INTENT_LABELS[row.intent] }));
}

/** One row per day in the shop's time zone: chats with a buyer message, orders confirmed. */
function daily(businessId: string, days: Period, timezone: string) {
  return query<{ label: string; conversations: number; orders: number }>(
    `with days as (
       select day::date as day from generate_series((now() at time zone $3)::date - ($2 - 1), (now() at time zone $3)::date, interval '1 day') as day
     ),
     chats as (
       select (at at time zone $3)::date as day, count(distinct chat_id)::int as count from telegram_messages
       where business_id = $1 and role = 'user' and at > now() - make_interval(days => $2 + 1) group by 1
     ),
     orders as (
       select (o.confirmed_at at time zone $3)::date as day, count(*)::int as count from sales_orders o
       where o.business_id = $1 and o.telegram_chat_id is not null and ${ORDERED} and o.confirmed_at > now() - make_interval(days => $2 + 1) group by 1
     )
     select to_char(d.day, 'Mon DD') as label, coalesce(c.count, 0) as conversations, coalesce(o.count, 0) as orders
     from days d left join chats c on c.day = d.day left join orders o on o.day = d.day order by d.day`,
    [businessId, days, timezone],
  );
}

/** USD per million tokens from AI_COST_INPUT_PER_M / AI_COST_OUTPUT_PER_M; null when neither is set (free tier). */
function tokenCost(inputTokens: number, outputTokens: number) {
  const input = Number(process.env.AI_COST_INPUT_PER_M || 0);
  const output = Number(process.env.AI_COST_OUTPUT_PER_M || 0);
  if (!input && !output) return null;
  return Math.round(((inputTokens / 1e6) * input + (outputTokens / 1e6) * output) * 100) / 100;
}

async function usage(businessId: string, days: Period) {
  const [row] = await query<{
    replies: number; model_calls: number; input_tokens: number; output_tokens: number; memory_updates: number; marketing_sent: number;
  }>(
    `select coalesce(sum(ai_replies), 0)::int as replies, coalesce(sum(model_calls), 0)::int as model_calls,
            coalesce(sum(input_tokens), 0)::float as input_tokens, coalesce(sum(output_tokens), 0)::float as output_tokens,
            coalesce(sum(memory_updates), 0)::int as memory_updates, coalesce(sum(marketing_sent), 0)::int as marketing_sent
     from ai_usage_daily where business_id = $1 and day > current_date - $2::int`,
    [businessId, days],
  );
  return { ...row, cost_usd: tokenCost(row.input_tokens, row.output_tokens) };
}

export async function results(business: { id: string; timezone: string; currency: string }, days: Period) {
  const [headline, funnelRow, extra, products, wants, chart, ai] = await Promise.all([
    resultsHeadline(business.id, days, business.timezone, business.currency),
    funnel(business.id, days),
    satisfactionAndCampaigns(business.id, days),
    topProducts(business.id, days),
    intents(business.id, days),
    daily(business.id, days, business.timezone),
    usage(business.id, days),
  ]);
  const { team_chats: teamChats, alerts, ...stages } = funnelRow;
  return {
    days, headline, funnel: stages,
    team: { chats: teamChats, conversations: stages.conversations, alerts },
    ...extra, products, intents: wants, daily: chart, usage: ai,
  };
}

export type Results = Awaited<ReturnType<typeof results>>;
