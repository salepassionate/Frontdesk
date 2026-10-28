-- Database-driven industry templates schema
-- Allows dynamic creation, customization, and extension of industry verticals,
-- services, FAQs, and AI agent personas without requiring code redeployment.

create table if not exists industry_templates (
  id text primary key,
  name text not null,
  emoji text not null default '🏢',
  description text default '',
  category text default 'services',
  chat_mode text default 'booking',
  modules jsonb not null default '{}'::jsonb,
  custom_terms jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists template_services (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references industry_templates(id) on delete cascade,
  name text not null,
  duration_minutes integer not null default 30,
  price numeric(10,2) not null default 0.00,
  description text,
  is_popular boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists template_faqs (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references industry_templates(id) on delete cascade,
  question text not null,
  answer text not null,
  topic text default 'General',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists template_agents (
  id uuid primary key default gen_random_uuid(),
  template_id text not null references industry_templates(id) on delete cascade,
  name text not null,
  voice text not null default 'alloy',
  personality text default 'warm, polite and efficient',
  greeting text not null,
  system_prompt text not null,
  agent_role text not null default 'receptionist',
  sales_style text not null default 'friendly',
  sales_goal text default 'help customers and schedule bookings',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_template_services_template on template_services(template_id);
create index if not exists idx_template_faqs_template on template_faqs(template_id);
create index if not exists idx_template_agents_template on template_agents(template_id);
