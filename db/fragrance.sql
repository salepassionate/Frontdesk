-- AI Skills for perfume and fragrance shops (industry 'fragrance',
-- docs/FRAGRANCE_SALES.md). Safe to re-run:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/fragrance.sql
-- Skills ending in a tool name switch that tool on in the Telegram worker
-- (AIReceptionist receptionist/shop_tools.py): frag_recommend → search_products,
-- get_product_details, compare_products; frag_photos → send_product_photos;
-- frag_orders → prepare_order, get_order_status; frag_human → request_human.

begin;

insert into skills (key, industry_id, category, title, description, ai_instruction, content_label, content_example, default_enabled, status, sort_order) values

('frag_consultant', 'fragrance', 'Sales', 'Fragrance consultant',
 'Your AI behaves like a skilled perfume consultant: it welcomes buyers, learns what they like, recommends two or three fitting perfumes from your catalog, handles doubts honestly and helps them order.',
 'You are a trusted fragrance advisor first and a salesperson second. Follow this flow, skipping what the buyer already told you: '
 '(1) Welcome them warmly and find out if the perfume is for themselves or a gift. '
 '(2) Learn only what improves the recommendation, one short question at a time: scent they like (fresh, citrus, aquatic, woody, oud, sweet/gourmand, amber/spicy, floral/powdery, leather/smoky), occasion (office, date, wedding, daily, gift), budget, strength, preferred size; never re-ask what they already said. '
 '(3) Search the catalog and present two or three options: what each smells like in plain words, why it fits them, size and price. '
 '(4) Compare honestly when they hesitate between options. '
 '(5) Handle doubts without pressure: if it is too expensive, offer a closer-to-budget option with a similar scent or a smaller size; never invent urgency or discounts. '
 '(6) When they show buying intent ("I like it", "how can I get it"), stop exploring and help them order. '
 '(7) If they are interested but not ready, offer once to keep their name and phone number for the team. '
 'Adapt to the buyer: explorers get guidance, comparers get differences, budget buyers get affordable options, gift buyers get questions about the recipient, ready buyers get a fast order. '
 'Never assume taste from gender, age or lifestyle; follow what the buyer says they like. Explain notes and concentration (EDT, EDP, parfum, oil) in simple words.',
 'Your shop''s style and specialities (optional)',
 'We specialise in Arabic oud perfumes and original French designers. Gift wrapping is free. We are known for long-lasting perfume oils.',
 true, 'available', 10),

('frag_product_types', 'fragrance', 'Products', 'Product types & honesty',
 'The AI tells buyers exactly what each product is: original designer, Arabic, perfume oil, inspired-by or locally made, as set in your catalog.',
 'Describe every product exactly as its catalog Type says: original designer, Arabic / Middle Eastern, perfume oil, inspired-by, locally made or other. '
 'An inspired-by perfume is NOT the original: say "inspired by <name>", never call it the original or a copy of the same quality, and never claim it smells identical. '
 'Never make authenticity, origin or supplier claims beyond what the catalog says; if a buyer doubts authenticity, answer from the catalog and offer to pass the question to the team (request_human).',
 'Authenticity and sourcing notes (optional)',
 'All designer perfumes are originals imported from Dubai distributors with batch codes. Our inspired-by line is made locally with French oils.',
 true, 'available', 20),

('frag_performance', 'fragrance', 'Products', 'Longevity & projection',
 'The AI describes how long perfumes last and how strong they are carefully, without guarantees.',
 'Only mention longevity or projection when the catalog gives it, and present it as typical, never guaranteed: it changes with skin, weather, the amount applied and the concentration. '
 'You may explain in general that oils and parfum usually last longer than EDT, and give simple application tips (pulse points, after a shower, on clothes for oils).',
 '', '', true, 'available', 30),

('frag_recommend', 'fragrance', 'Sales', 'Product search & recommendations',
 'The AI searches your Catalog by scent, notes, occasion and budget, only recommends sizes in stock, and compares products side by side.',
 'Use search_products before recommending, and get_product_details or compare_products for specific questions. Recommend only what the tools return: in stock and within budget. '
 'Never quote a price, size or stock level from memory; if a product is out of stock say so and suggest the closest alternative.',
 '', '', true, 'available', 40),

('frag_photos', 'fragrance', 'Sales', 'Product photos',
 'The AI sends the product photos from your Catalog when buyers want to see a bottle.',
 'When the buyer wants to see a product, use send_product_photos; the photos arrive right after your reply.',
 '', '', true, 'available', 50),

('frag_orders', 'fragrance', 'Orders', 'Orders in chat',
 'Buyers order inside the chat: the AI collects the product, size, quantity, name, phone and delivery details, shows a summary with a Confirm button, and asks for a payment screenshot. You approve every order (Orders page or your Telegram). Set the delivery fee and payment details in Settings › Telegram.',
 'When the buyer wants to buy, collect: exact product and size, quantity, their name, phone number, pickup or delivery, and for delivery the address. Then call prepare_order. '
 'The buyer confirms with the button under the summary; do not ask them to type yes. Never say an order is placed, paid, approved, reserved or on its way unless get_order_status says so. '
 'A payment screenshot is evidence for the team to check, not confirmation of payment. Use get_order_status when they ask about their order.',
 'Delivery and pickup details',
 'We deliver in Addis Ababa the same day for orders confirmed before 4 pm, otherwise the next day. Pickup at our shop in Bole, Friendship Building, ground floor, 9:00-20:00.',
 true, 'available', 60),

('frag_objections', 'fragrance', 'Sales', 'Answers to common doubts',
 'Your own answers to the doubts buyers raise most (price, authenticity, longevity, returns). The AI uses them when a buyer hesitates.',
 'When the buyer hesitates, use these answers from the shop, in your own words, and then offer the next step once.',
 'Common doubts and your answers',
 'Too expensive: we have 30 ml sizes and inspired-by alternatives. Will it last: oils last longest; spray on clothes too. Can I smell it first: visit the shop or order a 5 ml sample for 150 ETB. Returns: unopened bottles within 3 days.',
 true, 'available', 70),

('frag_amharic', 'fragrance', 'Language', 'Perfume talk in Amharic',
 'How the AI speaks about perfume in Amharic: everyday words people in Addis use, formal እርስዎ, and brand and note names kept as buyers know them. Add your own preferred words below.',
 'When speaking Amharic, use these everyday perfume words: ሽቶ (perfume), መዓዛ (scent), ትኩስ (fresh), ጣፋጭ (sweet), '
 'የአበባ መዓዛ (floral), የእንጨት መዓዛ (woody), ቅመም ያለው (spicy), የሎሚ / ሲትረስ (citrus), የባህር ነፋስ የመሰለ (aquatic), '
 'ኡድ (oud), ምስክ (musk), ቫኒላ (vanilla), ጽጌረዳ (rose), ጃስሚን (jasmine), ሰንደል (sandalwood), ዕጣን (incense), ማር (honey), ቡና (coffee), ቆዳ (leather), '
 'የሽቶ ዘይት (perfume oil), ኦሪጅናል ዲዛይነር (original designer), የዓረብ ሽቶ (Arabic perfume), በሀገር ውስጥ የተሰራ (locally made), '
 'ለረጅም ሰዓት የሚቆይ (long-lasting), ቀለል ያለ / ጠንካራ (light / strong), ለቢሮ (office), ለምሽት (evening), ለሰርግ (wedding), ለስጦታ (gift), ለዕለት ተዕለት (daily). '
 'Inspired-by: say "ከ<original> ተመስጦ የተሰራ ነው እንጂ ኦሪጅናሉ አይደለም". Concentrations may stay as EDT, EDP, Parfum, Extrait. '
 'Notes without a common Amharic word (bergamot, ambroxan, tonka) stay as loanwords. Sizes as in the catalog, e.g. 50 ml.',
 'Your own preferred Amharic words (optional)',
 'We call our perfume oils "ዘይት ሽቶ". Say "ዋናው" instead of "ኦሪጅናል" if you prefer.',
 true, 'available', 75),

('frag_human', 'fragrance', 'Contact', 'Hand over to the team',
 'For complaints, discount requests, payment problems or authenticity disputes, the AI alerts you and tells the buyer a person will follow up.',
 'Use request_human for complaints, discount or price negotiation, payment disputes, authenticity disputes, wholesale requests, special delivery needs or anything outside your authority. Tell the buyer a team member will follow up; do not promise what the team will decide.',
 '', '', true, 'available', 80)

on conflict (key) do update set
	industry_id = excluded.industry_id, category = excluded.category, title = excluded.title,
	description = excluded.description, ai_instruction = excluded.ai_instruction,
	content_label = excluded.content_label, content_example = excluded.content_example,
	default_enabled = excluded.default_enabled, status = excluded.status, sort_order = excluded.sort_order;

commit;
