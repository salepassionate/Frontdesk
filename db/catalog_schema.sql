-- Schema-driven catalog fields, owner-curated alternatives, and what the AI
-- remembers about each customer (docs/FRAGRANCE_SALES.md). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/catalog_schema.sql
-- New databases load it automatically (docker-compose.yml, after fragrance.sql).

begin;

-- ---------------------------------------------------------------------------
-- Attribute definitions: the fields a product of an industry has
-- ---------------------------------------------------------------------------
-- Standard fields (business_id null) come with the industry; a business may add
-- its own later (business_id set). Values live in catalog_items.details as
-- {key: <label>, value} rows, so the editor, the storefront and the AI all read
-- the same data; 'multi' values are stored comma-separated.
create table if not exists attribute_definitions (
	id uuid primary key default gen_random_uuid(),
	industry_id text,                                    -- null = every industry
	business_id uuid references businesses(id) on delete cascade, -- null = standard field
	key text not null,                                   -- stable id, e.g. 'family'
	label text not null,                                 -- shown to owners and stored as the details key
	label_am text not null default '',
	kind text not null check (kind in ('text', 'choice', 'multi', 'notes', 'number')),
	options jsonb not null default '[]',                 -- for choice / multi: ["Fresh & citrus", …]
	help text not null default '',
	ai_use text not null default 'match' check (ai_use in ('filter', 'match', 'describe', 'hidden')),
	sort_order int not null default 0
);
create unique index if not exists attribute_definitions_standard on attribute_definitions(industry_id, key) where business_id is null;
create unique index if not exists attribute_definitions_business on attribute_definitions(business_id, key) where business_id is not null;

insert into attribute_definitions (industry_id, key, label, label_am, kind, options, help, ai_use, sort_order)
values
('fragrance', 'brand', 'Brand', 'ብራንድ', 'text', '[]', 'e.g. Dior, Lattafa, your own house brand', 'match', 10),
('fragrance', 'type', 'Type', 'ዓይነት', 'choice',
 '["Original designer", "Arabic", "Perfume oil", "Inspired-by", "Locally made", "Niche", "Body mist", "Bakhoor / incense", "Gift set", "Other"]',
 'What the product is. The AI never presents an inspired-by product as the original.', 'filter', 20),
('fragrance', 'inspired_by', 'Inspired by', 'የተመሰጠበት', 'text', '[]', 'Only for inspired-by products: the original it is inspired by', 'describe', 30),
('fragrance', 'family', 'Family', 'የመዓዛ ቤተሰብ', 'multi',
 '["Fresh & citrus", "Aquatic & clean", "Woody & aromatic", "Oud & resinous", "Sweet & gourmand", "Amber & spicy", "Floral & powdery", "Leather & smoky", "Musk", "Green"]',
 'Pick one or two', 'match', 40),
('fragrance', 'top_notes', 'Top notes', 'የመጀመሪያ ኖቶች', 'notes', '[]', 'Comma-separated, e.g. Bergamot, Lemon', 'match', 50),
('fragrance', 'heart_notes', 'Heart notes', 'የመካከለኛ ኖቶች', 'notes', '[]', 'e.g. Rose, Jasmine', 'match', 60),
('fragrance', 'base_notes', 'Base notes', 'የመሠረት ኖቶች', 'notes', '[]', 'e.g. Vanilla, Oud, Musk', 'match', 70),
('fragrance', 'concentration', 'Concentration', 'ጥንካሬ (ኮንሰንትሬሽን)', 'choice',
 '["Eau de Cologne", "Eau de Toilette", "Eau de Parfum", "Parfum", "Extrait de Parfum", "Perfume oil", "Body mist"]', '', 'describe', 80),
('fragrance', 'gender', 'Gender', 'ለማን', 'choice', '["Women", "Men", "Unisex", "Women / unisex", "Men / unisex"]',
 'Who it is usually worn by; the AI still follows what the customer likes', 'filter', 90),
('fragrance', 'occasions', 'Occasions', 'አጋጣሚዎች', 'multi',
 '["Daily", "Office", "Date night", "Evening", "Wedding", "Special occasions", "Gift", "Gym & sport", "Prayer", "Holidays"]', '', 'match', 100),
('fragrance', 'season', 'Season', 'ወቅት', 'multi', '["Hot weather", "Cool weather", "Rainy season", "All year"]', '', 'match', 110),
('fragrance', 'longevity', 'Longevity', 'የሚቆይበት ጊዜ', 'choice',
 '["2-4 hours", "4-6 hours", "6-8 hours", "8-10 hours", "10+ hours"]', 'Typical, on skin; the AI says it varies', 'describe', 120),
('fragrance', 'projection', 'Projection', 'የሚሸትበት ርቀት', 'choice', '["Soft", "Moderate", "Strong", "Very strong"]', 'How far it is noticed', 'describe', 130),
('fragrance', 'origin', 'Origin', 'የተሰራበት', 'text', '[]', 'Country or maker, if you want customers to know', 'describe', 140)
on conflict (industry_id, key) where business_id is null do update set
	label = excluded.label, label_am = excluded.label_am, kind = excluded.kind, options = excluded.options,
	help = excluded.help, ai_use = excluded.ai_use, sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- The owner's own product suggestions
-- ---------------------------------------------------------------------------
--   cheaper    a lower-priced alternative ("too expensive?" → this first)
--   similar    smells alike / same style
--   pairs_with goes well with it (body mist, gift box, layering oil)
create table if not exists catalog_item_links (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	item_id uuid not null references catalog_items(id) on delete cascade,
	related_id uuid not null references catalog_items(id) on delete cascade,
	kind text not null check (kind in ('cheaper', 'similar', 'pairs_with')),
	note text not null default '',
	created_at timestamptz not null default now(),
	check (item_id <> related_id),
	unique (item_id, related_id, kind)
);
create index if not exists catalog_item_links_item on catalog_item_links(item_id);

-- ---------------------------------------------------------------------------
-- What the AI remembers about each customer (one row per Telegram chat)
-- ---------------------------------------------------------------------------
-- profile: {for_whom, occasions[], budget_max, likes[], dislikes[], interested_in[],
--           rejected[{product, reason}], purchased[], concerns[], personal_notes[]}
-- intent:  exploring | comparing | budget | gift | ready_to_buy | returning | complaint
-- Written by the Telegram worker after conversations (receptionist/customer_memory.py);
-- the owner can read it on the customer's card and make the AI forget it.
create table if not exists customer_memories (
	business_id uuid not null references businesses(id) on delete cascade,
	chat_id bigint not null,
	profile jsonb not null default '{}',
	summary text not null default '',
	intent text not null default '' check (intent in
		('', 'exploring', 'comparing', 'budget', 'gift', 'ready_to_buy', 'returning', 'complaint')),
	intent_counts jsonb not null default '{}',           -- {"gift": 3, "comparing": 1}: what brings this customer
	messages_seen int not null default 0,
	updated_at timestamptz not null default now(),
	primary key (business_id, chat_id)
);

commit;
