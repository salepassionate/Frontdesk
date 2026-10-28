import { adminEmails } from './auth';
import { query } from './db';
import { devFreeCheckout, platformChapaKey } from './chapa';
import { PLANS } from '@/constants';

// Server-only. Data for the admin panel (APP_SPEC G1–G12), across all
// businesses. Every function is reached only through requireAdmin().

const n = (value: unknown) => Number(value ?? 0);

async function overview() {
  const [stats] = await query<Record<string, string>>(
    `select (select count(*) from users) as users,
            (select count(*) from businesses) as businesses,
            (select count(*) from businesses where plan = 'pro') as pro,
            (select count(*) from businesses where plan = 'business') as business,
            (select count(*) from subscriptions where status = 'active' and period_end > now()) as active_subscriptions,
            (select count(*) from conversations where started_at::date = current_date) as calls_today,
            (select count(*) from appointments where created_at::date = current_date) as appointments_today`,
  );
  const recentBusinesses = await query(
    `select b.id, b.name, b.city, b.state, b.created_at, u.email::text as email
     from businesses b join users u on u.id = b.owner_id order by b.created_at desc limit 5`,
  );
  const recentSubscriptions = await query(
    `select s.id, s.plan, s.kind, s.status, s.amount::float as amount, s.created_at, b.name
     from subscriptions s join businesses b on b.id = s.business_id order by s.created_at desc limit 5`,
  );
  return {
    stats: {
      users: n(stats.users), businesses: n(stats.businesses),
      monthlyRevenue: n(stats.pro) * PLANS.pro.price + n(stats.business) * PLANS.business.price,
      activeSubscriptions: n(stats.active_subscriptions), callsToday: n(stats.calls_today), appointmentsToday: n(stats.appointments_today),
    },
    recentBusinesses, recentSubscriptions, updatedAt: new Date().toISOString(),
  };
}

async function users() {
  const rows = await query(
    `select u.id, u.email::text as email, u.full_name, u.status, u.email_verified, u.created_at, u.last_sign_in_at,
            b.id as business_id, b.name as business_name, b.plan,
            exists (select 1 from client_profiles c where c.user_id = u.id) as is_client
     from users u left join businesses b on b.owner_id = u.id order by u.created_at desc`,
  );
  const admins = adminEmails();
  return { users: rows.map(row => ({ ...row, is_admin: admins.includes(String(row.email).toLowerCase()) })) };
}

async function businesses() {
  return {
    businesses: await query(
      `select b.id, b.name, b.slug, b.email, b.phone, b.city, b.state, b.plan, b.is_active, b.created_at, u.email::text as owner_email,
              coalesce(a.replies, 0) as ai_replies_30d, coalesce(a.tokens, 0) as ai_tokens_30d
       from businesses b join users u on u.id = b.owner_id
       left join (select business_id, sum(ai_replies)::int as replies, sum(input_tokens + output_tokens)::float as tokens
                  from ai_usage_daily where day > current_date - 30 group by business_id) a on a.business_id = b.id
       order by b.created_at desc`,
    ),
  };
}

async function subscriptions() {
  const rows = await query(
    `select b.id as business_id, b.name, u.email::text as email, b.plan, s.status, s.period_start, s.period_end, s.amount::float as amount, b.created_at
     from businesses b join users u on u.id = b.owner_id
     left join lateral (select * from subscriptions s where s.business_id = b.id and s.kind = 'plan' order by s.created_at desc limit 1) s on true
     order by b.created_at desc`,
  );
  const websites = await query(
    `select w.slug, w.subscription_status, w.subscription_period_end, w.is_published, b.name
     from agency_websites w join businesses b on b.id = w.business_id where w.subscription_status <> 'none' order by w.updated_at desc`,
  );
  return { subscriptions: rows, websites };
}

async function payments() {
  return {
    payments: await query(
      `select p.id, p.kind, p.amount::float as amount, p.currency, p.status, p.payment_ref, p.payer_email, p.description, p.created_at,
              b.name as business_name
       from payments p left join businesses b on b.id = p.business_id order by p.created_at desc limit 500`,
    ),
  };
}

async function agents() {
  return {
    agents: await query(
      `select a.id, a.name, a.voice, a.language, a.is_active, a.created_at, b.name as business_name
       from agents a join businesses b on b.id = a.business_id order by a.created_at desc`,
    ),
  };
}

async function calls() {
  return {
    calls: await query(
      `select c.id, c.caller_name, c.caller_phone, c.status, c.sentiment, c.booked, c.duration_seconds, c.source, c.started_at,
              b.name as business_name, a.name as agent_name
       from conversations c join businesses b on b.id = c.business_id left join agents a on a.id = c.agent_id
       order by c.started_at desc limit 500`,
    ),
  };
}

async function appointments() {
  return {
    appointments: await query(
      `select a.id, a.customer_name, a.customer_email::text as customer_email, a.scheduled_at, a.status, a.payment_status,
              a.amount_paid::float as amount_paid, a.created_at, b.name as business_name, b.currency
       from appointments a join businesses b on b.id = a.business_id order by a.scheduled_at desc limit 500`,
    ),
  };
}

async function catalog() {
  return {
    items: await query(
      `select i.id, i.title, i.city, i.state, i.price::float as price, i.price_type, i.item_type, i.status, i.is_featured,
              i.storefront_enabled, i.created_at, b.name as business_name, b.currency
       from catalog_items i join businesses b on b.id = i.business_id order by i.created_at desc limit 500`,
    ),
  };
}

async function analytics() {
  const signups = await query(
    `select to_char(day, 'Mon DD') as label, (select count(*)::int from businesses where created_at::date = day) as value
     from generate_series(current_date - 29, current_date, interval '1 day') day order by day`,
  );
  const callVolume = await query(
    `select to_char(day, 'Mon DD') as label, (select count(*)::int from conversations where started_at::date = day) as value
     from generate_series(current_date - 29, current_date, interval '1 day') day order by day`,
  );
  const plans = await query(`select plan, count(*)::int as count from businesses group by plan`);
  const top = await query(
    `select b.name, count(a.id)::int as count from businesses b left join appointments a on a.business_id = b.id
     group by b.id order by count desc, b.name limit 5`,
  );
  const sentiment = await query(`select coalesce(sentiment, 'unknown') as sentiment, count(*)::int as count from conversations group by 1`);
  const [totals] = await query<{ businesses: number; calls: number }>(
    'select (select count(*)::int from businesses) as businesses, (select count(*)::int from conversations) as calls',
  );
  return { signups, callVolume, plans, top, sentiment, totals };
}

async function appeals() {
  return {
    appeals: await query(
      `select a.id, a.message, a.documents, a.status, a.admin_response, a.reviewed_at, a.created_at, u.id as user_id, u.email::text as email,
              (select user_message from account_blocks k where k.user_id = u.id and k.lifted_at is null order by k.created_at desc limit 1) as user_message,
              (select internal_reason from account_blocks k where k.user_id = u.id and k.lifted_at is null order by k.created_at desc limit 1) as internal_reason
       from account_appeals a join users u on u.id = a.user_id order by a.created_at desc`,
    ),
  };
}

async function templates() {
  const templates = await query(
    `select 
      t.id, t.name, t.emoji, t.description, t.category, t.chat_mode, t.is_active, t.custom_terms, t.created_at,
      count(distinct s.id)::int as services_count,
      count(distinct f.id)::int as faqs_count,
      count(distinct a.id)::int as agents_count
    from industry_templates t
    left join template_services s on s.template_id = t.id
    left join template_faqs f on f.template_id = t.id
    left join template_agents a on a.template_id = t.id
    group by t.id, t.name, t.emoji, t.description, t.category, t.chat_mode, t.is_active, t.custom_terms, t.created_at
    order by t.name`,
  );
  const [stats] = await query<{
    total_templates: number;
    active_templates: number;
    total_services: number;
    total_faqs: number;
  }>(
    `select 
      (select count(*)::int from industry_templates) as total_templates,
      (select count(*)::int from industry_templates where is_active = true) as active_templates,
      (select count(*)::int from template_services) as total_services,
      (select count(*)::int from template_faqs) as total_faqs`,
  );
  return { templates, stats };
}

async function system() {
  return {
    node: process.version, mode: process.env.NODE_ENV ?? 'development',
    services: [
      { name: 'Chapa Payments (platform)', variable: 'CHAPA_SECRET_KEY', configured: Boolean(platformChapaKey()), note: devFreeCheckout() ? 'Local test checkout on (DEV_FREE_CHECKOUT)' : '' },
      { name: 'PostgreSQL Database', variable: 'DATABASE_URL', configured: Boolean(process.env.DATABASE_URL), note: '' },
      { name: 'Email (SMTP)', variable: 'SMTP_URL', configured: Boolean(process.env.SMTP_URL), note: process.env.SMTP_URL?.includes('127.0.0.1:1025') ? 'Local Mailpit inbox' : '' },
      { name: 'LiveKit (voice)', variable: 'LIVEKIT_API_KEY', configured: Boolean(process.env.LIVEKIT_API_KEY && process.env.NEXT_PUBLIC_LIVEKIT_URL), note: '' },
      { name: 'Admin Auth', variable: 'ADMIN_EMAILS', configured: adminEmails().length > 0, note: '' },
    ],
    admins: adminEmails(),
  };
}

export const ADMIN_LISTS: Record<string, () => Promise<unknown>> = {
  overview, users, businesses, subscriptions, payments, agents, calls, appointments, catalog, templates, analytics, appeals, system,
};
