-- AI Skills: what the receptionist may talk about, per industry, and each
-- business's own choices (on/off, its details, its custom topics).
--
-- `skills` is the platform's menu. This file is safe to re-run: it creates
-- the tables if missing and upserts the menu, so edit a skill here and run
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/skills.sql
-- New databases load it automatically (docker-compose.yml, after schema.sql).
-- The dashboard (Skills page) and the Python receptionist both read it.

begin;

create table if not exists skills (
	key text primary key,
	industry_id text, -- null = every industry
	category text not null,
	title text not null,
	description text not null,      -- shown to the business owner
	ai_instruction text not null,   -- what the AI does when the skill is on
	content_label text not null default '',   -- '' = the skill has no owner details
	content_example text not null default '',
	default_enabled boolean not null default false,
	status text not null default 'available' check (status in ('available', 'coming_soon')),
	sort_order int not null default 0
);

-- A business's setting for a menu skill (skill_key) or one of its own custom
-- topics (skill_key null, title required). No row = the menu default.
create table if not exists business_skills (
	id uuid primary key default gen_random_uuid(),
	business_id uuid not null references businesses(id) on delete cascade,
	skill_key text references skills(key) on delete cascade,
	title text not null default '',
	content text not null default '',
	enabled boolean not null default true,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (skill_key is not null or title <> '')
);
create unique index if not exists business_skills_key on business_skills(business_id, skill_key) where skill_key is not null;
create index if not exists business_skills_business on business_skills(business_id);

insert into skills (key, industry_id, category, title, description, ai_instruction, content_label, content_example, default_enabled, status, sort_order) values

-- Real estate (developers selling units in projects) ------------------------
('re_property_details', 'real_estate', 'Properties', 'Property & unit details',
 'Share the specs of your listings from the Catalog: size, bedrooms, bathrooms, floor, finishing, parking and amenities.',
 'Answer questions about each property and unit using only the listing details provided. Mention size, bedrooms, floor, finishing and amenities when relevant.',
 'General notes about your units (optional)',
 'All apartments come with full finishing: ceramic floors, granite kitchen tops, built-in wardrobes. Every building has two elevators, a standby generator and underground parking.',
 true, 'available', 10),
('re_availability', 'real_estate', 'Properties', 'Availability & units left',
 'Tell callers which units are still available, reserved or sold out.',
 'Tell callers what is available, reserved or sold out using only the details provided. Never promise a unit is available unless it is listed as available.',
 'Current availability',
 'Noah Park View: 12 two-bedroom and 4 three-bedroom units left. Studios are sold out. Noah Centrum: shops on the ground floor still available.',
 true, 'available', 20),
('re_pricing', 'real_estate', 'Properties', 'Share prices',
 'Let the AI quote your listing prices. Turn off if you prefer to discuss prices only with your sales team.',
 'You may quote prices exactly as listed. Do not negotiate or offer discounts that are not written here.',
 'Price notes (optional)',
 'Prices are per square metre and valid until the end of the month. 5% discount for full cash payment.',
 true, 'available', 30),
('re_location', 'real_estate', 'Properties', 'Location & neighbourhood',
 'Describe where your projects are, nearby landmarks, roads, schools and how to get there.',
 'Describe locations, landmarks and directions using only the details provided.',
 'Locations and directions',
 'Noah Park View is in Bole, 5 minutes from Edna Mall, next to the Ring Road. Our sales office is on the ground floor of Noah Centrum, Kazanchis.',
 true, 'available', 40),
('re_site_visit', 'real_estate', 'Visits', 'Book site visits',
 'Let callers book a visit to a project or the sales office.',
 'Offer to book a site visit when a caller is interested, and include the project name in the booking notes.',
 'Visit instructions (optional)',
 'Site visits Monday to Saturday, 9:00 to 17:00. Please bring an ID. Meet our sales team at the project gate.',
 true, 'available', 50),
('re_payment_plans', 'real_estate', 'Payment', 'Payment plans',
 'Explain your down payment and installment schedule.',
 'Explain the payment plans exactly as written. Do not invent percentages, amounts or dates.',
 'Your payment plans',
 '30% down payment when signing, 40% in four installments during construction, 30% on handover. Full cash payment gets a 5% discount.',
 true, 'available', 60),
('re_bank_loans', 'real_estate', 'Payment', 'Bank loans & mortgages',
 'Tell callers which banks you work with and how bank financing works.',
 'Explain bank financing options using only the details provided.',
 'Bank financing details',
 'We work with Commercial Bank of Ethiopia and Awash Bank. Buyers can finance up to 70% after paying the down payment; we help prepare the documents.',
 false, 'available', 70),
('re_diaspora', 'real_estate', 'Payment', 'Diaspora buyers',
 'Explain how Ethiopians abroad can buy: USD payments, video tours, power of attorney.',
 'Help buyers living abroad using only the details provided: payment in foreign currency, remote viewing and paperwork.',
 'Process for buyers abroad',
 'Diaspora buyers can pay in USD by bank transfer to our foreign currency account. We offer live video tours and help with power of attorney through the embassy.',
 false, 'available', 80),
('re_legal', 'real_estate', 'Process', 'Legal & documents',
 'Explain title deeds, ownership transfer and which documents buyers need.',
 'Explain the buying process and required documents using only the details provided. Do not give legal advice beyond it.',
 'Buying process and documents',
 'Buyers sign a sales agreement at our office. The title deed is transferred after full payment and handover. Bring a Kebele or national ID and a passport photo.',
 false, 'available', 90),
('re_construction', 'real_estate', 'Process', 'Construction progress & handover',
 'Share how far construction is and when units are handed over.',
 'Share construction progress and handover dates using only the details provided. Never promise dates that are not written here.',
 'Progress and handover dates',
 'Noah Park View: structure complete, finishing in progress, handover planned for mid-2027. Noah Yeka Hills: foundation stage.',
 false, 'available', 100),

('re_property_search', 'real_estate', 'Properties', 'Property search',
 'Callers describe what they want (area, budget, bedrooms, sale or rent) and the AI suggests matching listings from your Catalog, with photo cards in the website chat.',
 'When a caller describes what they want rather than naming a property, use the search_properties tool and suggest the best matches.',
 '', '', true, 'available', 12),
('re_photos', 'real_estate', 'Properties', 'Show photos in chat',
 'The AI shows a listing''s photos in the website chat while it talks about it. Add photos to your Catalog listings.',
 'When a caller wants to see a property, use the show_property_photos tool.',
 '', '', true, 'available', 14),
('re_compare', 'real_estate', 'Properties', 'Compare properties',
 'Side-by-side comparison of two listings (price, location, size, bedrooms) as a table in the website chat.',
 'When a caller is choosing between two properties, use the compare_properties tool and summarise the differences.',
 '', '', true, 'available', 16),

-- Coming next (shown to owners, not yet used by the AI) ---------------------
('re_reserve_deposit', 'real_estate', 'Payment', 'Reserve with a deposit',
 'Callers reserve a unit by paying a deposit through Chapa.',
 '', '', '', false, 'coming_soon', 140),
('re_virtual_tour', 'real_estate', 'Visits', 'Video tour booking',
 'Book a live video tour for buyers who cannot visit in person.',
 '', '', '', false, 'coming_soon', 150),
('re_brochure', 'real_estate', 'Visits', 'Send brochure',
 'Email (later Telegram/SMS) a project brochure to interested callers.',
 '', '', '', false, 'coming_soon', 160),
('re_seller_leads', 'real_estate', 'Leads', 'Sell or list my property',
 'Capture owners who want to sell or rent out their property.',
 '', '', '', false, 'coming_soon', 170),

-- Every industry -------------------------------------------------------------
('gen_sales_qualify', null, 'Sales playbook', 'Qualifying questions',
 'What your sales agent finds out from every interested buyer, one question at a time, so your team gets qualified leads. Used when the agent''s role is Sales agent.',
 'Find out these things naturally, one question at a time, before recommending; never interrogate. Put what you learn in the booking notes or the message for the team.',
 'Questions to ask (optional)',
 'Budget; preferred area; how many bedrooms; when they want to move in; cash or installment payment; whether they live in Ethiopia or abroad.',
 true, 'available', 700),
('gen_sales_objections', null, 'Sales playbook', 'Answers to common objections',
 'How your sales agent answers doubts like "too expensive" or "is it safe to buy off-plan?". Write your own answers; the agent uses only these.',
 'When the buyer hesitates, answer their doubt with the matching answer below (never invent new claims), then offer the next step again once.',
 'Objections and your answers (optional)',
 'Too expensive: our payment plan starts with 20% down and the rest in installments. Is it safe: we have delivered 7 projects on time and the title deed is transferred at handover. I will think about it: offer a free site visit with no obligation.',
 true, 'available', 710),
('gen_selling_points', null, 'Sales playbook', 'Why buy from you',
 'The 3 to 5 strongest reasons to buy from you. Your sales agent weaves them into its recommendations.',
 'Mention the most relevant of these selling points when recommending; never exaggerate them.',
 'Your selling points (optional)',
 '7 projects delivered on time since 2015. Prime locations near schools and main roads. Up to 35% discount for full cash payment. Title deed transferred at handover.',
 true, 'available', 720),
('gen_presentation', null, 'Sales', 'Company presentation',
 'When callers ask about your company, services or projects, the AI opens a short full-screen presentation in the website chat (your intro, key listings with photos, payment options) and narrates it, ending with a form to leave their phone number. Mark your best listings as Featured in the Catalog.',
 'When a caller asks about the company, what you offer, your services or projects in general, use the present_business tool.',
 '', '', true, 'available', 800),
('gen_callback', null, 'Contact', 'Talk to a person',
 'When a caller asks for a person, the AI takes a callback request and alerts your team.',
 '', '', '', false, 'coming_soon', 900)

on conflict (key) do update set
	industry_id = excluded.industry_id, category = excluded.category, title = excluded.title,
	description = excluded.description, ai_instruction = excluded.ai_instruction,
	content_label = excluded.content_label, content_example = excluded.content_example,
	default_enabled = excluded.default_enabled, status = excluded.status, sort_order = excluded.sort_order;

commit;
