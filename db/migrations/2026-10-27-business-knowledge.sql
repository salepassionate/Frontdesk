-- Schema for business-specific AI knowledge documents and custom policies
-- Gives the AI receptionist / sales consultant deep domain knowledge about
-- the business's specific policies, staff bios, procedures, warranties, and special offerings.

create table if not exists business_knowledge (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  category text not null default 'general' check (category in ('general', 'policies', 'staff', 'pricing', 'faq', 'instructions')),
  content text not null check (length(trim(content)) between 10 and 10000),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_business_knowledge_business on business_knowledge(business_id);
