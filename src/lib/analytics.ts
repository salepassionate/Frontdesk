import { query } from './db';
import { parsePeriod, type Period } from './results';

// Server-only. The Analytics page: trends over the last 7, 30 or 90 days, in the shop's
// time zone. Results (src/lib/results.ts) answers "what did the AI achieve"; this answers
// "how is the business moving": one value per day for chats, orders, revenue, new customers,
// leads and bookings, order outcomes, the busiest weekdays and hours, and the best sellers.
// Works for shops (Telegram orders) and for appointment businesses alike: a series with no
// data is simply zero.

export { parsePeriod };

/** Orders the shop accepted: the sale happened (same rule as Results). */
const SALE = `o.status in ('approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled')`;

export type Day = {
  day: string; chats: number; orders: number; revenue: number; customers: number; leads: number; bookings: number;
};

export async function analytics(business: { id: string; timezone: string; currency: string }, days: Period) {
  const params = [business.id, days, business.timezone];
  const series = await query<Day>(
    `with days as (
       select d::date as day from generate_series(
         (now() at time zone $3)::date - ($2 - 1), (now() at time zone $3)::date, interval '1 day') d
     )
     select to_char(days.day, 'YYYY-MM-DD') as day,
       (select count(distinct m.chat_id)::int from telegram_messages m
        where m.business_id = $1 and m.role = 'user' and (m.at at time zone $3)::date = days.day) as chats,
       (select count(*)::int from sales_orders o
        where o.business_id = $1 and ${SALE} and (o.confirmed_at at time zone $3)::date = days.day) as orders,
       (select coalesce(sum(o.total), 0)::float from sales_orders o
        where o.business_id = $1 and ${SALE} and (o.confirmed_at at time zone $3)::date = days.day)
        + (select coalesce(sum(a.amount_paid), 0)::float from appointments a
           where a.business_id = $1 and (a.created_at at time zone $3)::date = days.day) as revenue,
       (select count(*)::int from customers c
        where c.business_id = $1 and (c.created_at at time zone $3)::date = days.day) as customers,
       (select count(*)::int from leads l
        where l.business_id = $1 and (l.created_at at time zone $3)::date = days.day) as leads,
       (select count(*)::int from appointments a
        where a.business_id = $1 and (a.created_at at time zone $3)::date = days.day) as bookings
     from days order by days.day`,
    params,
  );

  const since = `now() - make_interval(days => $2)`;
  const outcomes = await query<{ outcome: string; count: number }>(
    `select outcome, count(*)::int as count from (
       select case when o.status in ('approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled') then 'Accepted'
                   when o.status = 'rejected' then 'Rejected'
                   when o.status = 'cancelled' then 'Cancelled'
                   else 'Waiting' end as outcome
       from sales_orders o
       where o.business_id = $1 and o.status <> 'draft' and o.confirmed_at > ${since}
     ) t group by outcome order by count desc`,
    [business.id, days],
  );

  const weekdays = await query<{ dow: number; messages: number }>(
    `select extract(dow from m.at at time zone $3)::int as dow, count(*)::int as messages
     from telegram_messages m where m.business_id = $1 and m.role = 'user' and m.at > ${since}
     group by 1 order by 1`,
    params,
  );
  const hours = await query<{ hour: number; messages: number }>(
    `select extract(hour from m.at at time zone $3)::int as hour, count(*)::int as messages
     from telegram_messages m where m.business_id = $1 and m.role = 'user' and m.at > ${since}
     group by 1 order by 1`,
    params,
  );

  const products = await query<{ title: string; quantity: number; revenue: number }>(
    `select i.title, sum(i.quantity)::int as quantity, sum(i.line_total)::float as revenue
     from sales_order_items i join sales_orders o on o.id = i.order_id
     where o.business_id = $1 and ${SALE} and o.confirmed_at > ${since}
     group by i.title order by quantity desc, revenue desc limit 5`,
    [business.id, days],
  );

  const total = (pick: (day: Day) => number) => series.reduce((sum, day) => sum + pick(day), 0);
  const half = Math.floor(series.length / 2);
  const change = (pick: (day: Day) => number) => {
    const before = series.slice(0, half).reduce((sum, day) => sum + pick(day), 0);
    const after = series.slice(half).reduce((sum, day) => sum + pick(day), 0);
    return before === 0 ? null : Math.round(((after - before) / before) * 100);
  };

  return {
    days,
    currency: business.currency,
    series,
    totals: {
      revenue: total(day => day.revenue), orders: total(day => day.orders), customers: total(day => day.customers),
      leads: total(day => day.leads), bookings: total(day => day.bookings), chats: total(day => day.chats),
    },
    /** % change of the second half of the period over the first half (null when the first half is zero). */
    change: {
      revenue: change(day => day.revenue), orders: change(day => day.orders), customers: change(day => day.customers),
      chats: change(day => day.chats),
    },
    outcomes,
    weekdays: Array.from({ length: 7 }, (_, dow) => ({ dow, messages: weekdays.find(row => row.dow === dow)?.messages ?? 0 })),
    hours: Array.from({ length: 24 }, (_, hour) => ({ hour, messages: hours.find(row => row.hour === hour)?.messages ?? 0 })),
    products,
  };
}

export type Analytics = Awaited<ReturnType<typeof analytics>>;
