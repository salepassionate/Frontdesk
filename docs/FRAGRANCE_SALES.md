# AI sales consultant on Telegram (perfume shops first)

A shop connects its own Telegram bot. The AI acts as the shop's salesperson around
the clock: it learns what the buyer likes, recommends products from the catalog,
answers doubts honestly and prepares orders. The shop's team approves every order.
The first shop type is perfume and fragrance; any business whose products come in
sizes can use it (`industry_id` `fragrance` or `retail`, or any catalog with sizes).

## How it works

```
Buyer ─ shop's Telegram bot ─► AIReceptionist telegram worker (one process, every shop's bot)
                                  │  the shop comes from the bot that got the message, never from the AI
                                  ▼
                       AI (Gemini) + the shop's tools ──► Postgres (business_id on every row)
                                                              ▲
Owner ─ Telegram (Approve/Reject buttons) ───────────────────┤
Owner ─ Frontdesk dashboard (Orders, Catalog, Settings) ─────┘
```

| Piece | Where |
|---|---|
| Schema: sizes and stock, orders, payment screenshots, audit, rules as SQL functions | `db/sales.sql` |
| Fragrance knowledge (AI Skills menu for the `fragrance` industry) | `db/fragrance.sql` |
| Catalog search, cart and orders, no Telegram code (voice can reuse it) | `AIReceptionist/receptionist/shop_tools.py` |
| Telegram: the buyer's tools, buttons, screenshots, owner commands | `AIReceptionist/receptionist/telegram_shop.py` |
| Telegram worker (routes shops to the code above) | `AIReceptionist/receptionist/telegram_bot.py` |
| Demo shop "Addis Scent House" | `AIReceptionist/scripts/seed_fragrance_demo.py` |
| Scenario tests (PRD §16) | `AIReceptionist/scripts/sales_scenarios.py` |

## The rules

- **The AI never sets prices or stock.** It names a product and a size. The code reads
  the price from `catalog_variants`, and `sales_order_confirm` reads it again when the
  buyer confirms. Each order line stores the price at the time of the order.
- **Explicit confirmation.** The summary is built by code, not by the AI, and comes with
  a ✅ Confirm button. Only the chat that owns the draft can confirm it.
- **Order statuses:**

  | Status | Meaning |
  |---|---|
  | `draft` | The summary was shown; the buyer hasn't pressed Confirm. |
  | `awaiting_payment` | Confirmed. The shop has payment instructions, so the buyer is asked to pay. |
  | `pending_review` | A screenshot was received, or there is nothing to pay upfront. |
  | `approved` / `rejected` | The owner decided. |
  | `fulfilled` | Delivered or picked up. |
  | `cancelled` | Cancelled by the buyer or the team. |

  A chat has at most one draft (`sales_orders_one_draft`).
- **A payment screenshot is evidence, not payment.** It is saved in
  `frontdesk/private/payment-proofs/`, which is not public and is git-ignored. Only the
  owner sees it: on Telegram, or through the signed-in dashboard.
- **Only the owner approves.** Approval goes through `sales_order_review` (stock is
  taken all at once, or the approval fails with `out_of_stock`). From Telegram it is
  accepted only from the linked owner account; from the dashboard only from the
  business's own session. Approving twice does not take stock twice.
- **Hand-off.** Discount requests, complaints, payment or authenticity disputes and
  wholesale requests use `request_human`. That creates a lead, a dashboard alert and
  a Telegram alert to the owner.
- **Honesty.** Inspired-by products are never presented as the original. Longevity is
  "typical", never guaranteed. Nothing is said about authenticity beyond the catalog.

## Language (Amharic and English)

- **Choosing the buyer's language.** It is detected from each message: Ge'ez script, or
  Amharic typed in Latin letters ("selam, sheto efelgalehu"), means Amharic. English
  sentences mean English. Names, numbers and "ok" don't change the language. Each chat
  remembers its language (`telegram_chats.language`), and the buyer can also pick one
  with the 🇪🇹 / 🇬🇧 buttons shown after `/start`. Before anything is known, the shop's
  default is used (**Settings › Telegram › Buyers' language**, `businesses.chat_language`).
- **How the AI writes Amharic.** It always uses Ge'ez script, even when the buyer types in
  Latin letters. It addresses the buyer formally (እርስዎ), because the informal "you" is
  gendered. It keeps product and brand names as written in the catalog, and writes prices
  as `1,600 ብር`. The AI Skill *Perfume talk in Amharic* (`frag_amharic`) holds the
  everyday perfume vocabulary; owners can add their own words there.
- **Messages the bot writes itself** (welcome, order summary, buttons, confirmation,
  screenshot receipt, approval) are in `AIReceptionist/receptionist/shop_texts.py`, in
  both languages. **Native speakers should correct the Amharic there.** The dashboard's
  approve/reject message to the buyer repeats two of them, in `src/lib/sales-orders.ts`.
- **Owner alerts** use **Settings › Telegram › Your alerts' language**
  (`businesses.owner_language`).
- **Payment instructions are shown exactly as the owner typed them.** Write them in both
  languages.
- **Safeguards.** Small models sometimes put a letter from another alphabet inside an
  Amharic word (we saw Georgian ს and Devanagari ब). The worker detects this and has the
  reply rewritten by a call that runs no tools, so nothing happens twice. A busy (503) or
  rate-limited (429) model hands over to `LLM_FALLBACK_MODELS` (default
  `gemini-3.1-flash-lite,gemini-flash-latest`).

## Product profile, alternatives and customer memory (`db/catalog_schema.sql`)

- **Standard fields per industry** are in `attribute_definitions`. Fragrance has 14 of them:
  brand, type, inspired by, family, top/heart/base notes, concentration, gender, occasions,
  season, longevity, projection and origin. The editor shows them as dropdowns and chips
  (Catalog › item › Edit › *Fragrance profile*). Values are stored in `catalog_items.details`
  under the field's label, so the storefront and the AI read the same data. A business can
  get its own fields later (`business_id` set); the editor and AI already handle that.
- **The owner's own suggestions** are in `catalog_item_links`, set in Catalog › item ›
  *Alternatives & pairings*. Each link is a *cheaper alternative*, a *similar scent*, or
  *goes well with*. The AI tool `find_alternatives` offers these first, then in-stock
  products from the same scent family, then smaller sizes. "Too expensive" therefore leads
  to the shop's own answer, not the AI's guess.
- **Customer memory** is in `customer_memories`, one row per Telegram chat, written by
  `AIReceptionist/receptionist/customer_memory.py`.
  - About 20 seconds after a chat goes quiet, one small AI call updates a structured
    profile: for whom, occasions, budget (only if the customer named one), the customer's
    own likes and dislikes, products of interest and products turned down (with reasons),
    concerns and notes.
  - It also tags the conversation's **intent**: exploring, comparing, budget, gift,
    ready_to_buy, returning or complaint. Counts per intent are kept for later analytics.
  - **Purchases come from the orders table**, not from the AI.
  - The next conversation starts with this memory in the AI's instructions, so the bot
    builds on it and doesn't re-ask.
  - Owners see it on the customer's card (Pipeline › customer › *What the AI remembers*)
    and can press **Forget**.
  - The notes never guess the customer's gender, and never store payment details,
    addresses, health, religion or politics.

## Shop setup and importing from a Telegram channel (`db/shop_setup.sql`)

- **Shop templates** live in `src/constants/shop-templates.ts`: designer boutique, Arabic & oud
  house, oil & decant seller, online reseller and wholesaler. Picking one fills in the AI's tone,
  name and greeting, the fragrance skills' texts, and a delivery fee and payment-instructions
  starting point. It **only fills empty fields** and never overwrites what the owner wrote.
  `businesses.shop_template` remembers the choice.
- **The setup wizard** (`/dashboard/setup`) walks through: shop type → profile → AI salesperson →
  products → orders & payment → Telegram bot & owner link → done. New fragrance shops land
  there after signup; until it is finished or skipped (`businesses.setup_completed_at`), the
  Overview shows a "Finish setting up your shop" card.
- **Import from a Telegram channel** (Catalog, and wizard step 4) is in `src/lib/channel-import/`.
  - `read.ts` reads the latest ~80 posts of a **public** channel from its web preview
    (`t.me/s/<channel>`). No bot, account or login is needed; private `t.me/+…` links are refused.
  - `analyze.ts` has the AI turn posts into product drafts. A perfume posted twice is merged and
    the newest price wins. Prices and sizes are kept as written. "Inspired by X" / "X type" becomes
    an inspired-by product. Field values are restricted to the standard options. **Photos come only
    from the posts the product came from**; the AI never writes image addresses.
  - For famous perfumes the AI may suggest notes from general knowledge. Those drafts are flagged
    *AI-suggested notes — please check*, and the owner can leave them out.
  - The owner reviews everything (keep or skip, edit names and sizes, set stock per size).
    `apply.ts` then creates the products with their sizes and downloaded photos.
  - Runs are stored in `channel_imports` (reading → analyzing → ready → applied | failed), and the
    page polls their progress.

## Staff, roles and human takeover (`db/staff.sql`)

- **Roles.** The owner is `businesses.owner_id`. Staff are in `business_members`, one
  business each.

  | Role | Access |
  |---|---|
  | Owner | Everything |
  | Manager | Everything except billing, the Telegram bot token and staff management |
  | Sales | Inbox, customers, pipeline, leads and appointments; sees the catalog and orders, but not payment screenshots; cannot approve orders or change settings |

  `requireBusiness(user)` allows only owner and manager **by default**. A route has to opt in
  to `sales` explicitly, so new routes are safe.
- **Inviting staff.** In Dashboard › Team the owner invites by email. A link `/invite/<token>`
  (only its sha256 is stored, and it expires after 7 days) lets the person set a password and
  join. Each staff member can link their Telegram by sending `/staff <code>` to the shop's bot.
- **Who gets which Telegram alert** (`AIReceptionist/receptionist/telegram_team.py`):
  - New orders and payment screenshots go to the owner and managers. **Only they can press
    Approve / Reject.**
  - A customer who needs a person goes to the whole team, with **🙋 Take over / 🤖 Let AI continue**.
- **Human takeover.** `telegram_chats.handled_by` and `ai_paused_until` control it.
  - While a chat is taken over, the AI stays silent. The customer is told a team member
    joined, and their messages (text, photos and voice notes) are forwarded to the person
    handling the chat.
  - That person **answers with Telegram's "reply"** on the forwarded message;
    `telegram_relays` maps it back to the customer. Replying `/ai` hands the chat back.
  - Each answer pushes the pause forward by `businesses.takeover_hours` (default 4). After
    that the AI takes the chat back by itself.
  - Payment screenshots are still handled automatically during a takeover.
  - The dashboard **Inbox** shows every Telegram chat (AI, customer and team messages) with
    the same Take over / Hand back, and replying there takes the chat over too.

## Sales rules and after-sale care (`db/sales_rules.sql`)

- **Prices are computed only by the database.**
  - `sales_variant_price(size, quantity)` applies the best running promotion.
  - `sales_order_totals(order)` computes subtotal, discount, delivery fee and total.
  - The bot, order confirmation and dashboard all use them; the AI never computes a price.
- **Bargaining.** Settings › Telegram › *Discounts when buyers ask* (`businesses.discount_mode`):
  - **Never:** the AI says prices are fixed and offers a smaller size, a promotion or an
    alternative. This overrides the skill that hands discount requests to the team.
  - **Ask the team:** a discount request goes to a person (`request_human`).
  - **Allow up to X%:** the AI may use `offer_discount`, only when the buyer asks or hesitates
    over price. `sales_order_set_discount` caps it at X%, and confirmation re-checks it.
- **Highlights** (`catalog_items.highlight`: bestseller, new arrival, staff pick, clearance) are
  shown to the AI as "the shop's highlight — mention only if it fits", and slightly favoured in
  search ties.
- **Promotions** (Dashboard › Promotions): percent off chosen products or everything, with dates
  and an optional minimum quantity. When several apply, the biggest wins; they never add up.
  Order lines keep the list price and the promotion's name.
- **Upsell.** After `add_to_order`, the AI gives one friendly tip: the owner's *goes well with*
  pairing first, or else a bigger size that is clearly better value per ml. It doesn't repeat
  the tip if the buyer isn't interested.
- **Delivery updates.**
  - After approval, the owner's Telegram message gets **🚚 Out for delivery / 📦 Ready for
    pickup** and **✅ Delivered** buttons. The dashboard's chat orders have the same steps.
  - The rules are in `sales_order_advance`. The buyer is told at each step, in their language.
- **Satisfaction.**
  - `businesses.review_after_days` (default 2) after delivery, the bot asks the buyer for 1–5
    stars, once per order (`order_reviews`).
  - 4–5 stars: a thank-you and an invitation to come back. 1–3 stars: an apology plus an alert
    to the team with 🙋 Take over.
  - The average rating is shown on the Orders page.

## Campaigns with consent (`db/campaigns.sql`, `AIReceptionist/receptionist/telegram_campaigns.py`)

- **Consent first.** `telegram_chats.marketing_consent` is `unknown`, `yes` or `no`.
  - The bot asks **once**, after a confirmed order or a good rating, with
    🔔 *Yes, tell me / No thanks*. Only `yes` buyers get campaigns and refill reminders.
  - **"stop"** (also /stop, አቁም, በቃ…) switches marketing off immediately; the code answers it,
    not the AI. **/subscribe** switches it back on.
  - A buyer who blocked the bot (Telegram 403) is switched off automatically.
- **Frequency cap.** A buyer gets at most one marketing message every
  `businesses.marketing_gap_days` (default 3).
- **Campaigns** (Dashboard › Campaigns):
  - The owner writes the message in English and/or Amharic (`{name}` becomes the buyer's first
    name) and picks featured products; the first one's photo is attached. There are templates
    for new arrivals and Ethiopian holidays.
  - Audience: **all subscribers**, **matching taste** (remembered likes/interests vs the
    featured products' family, notes and names), or **bought before** (also matched by name,
    so re-added products still count).
  - `campaign_audience()` decides who gets it. The dashboard's preview and the actual sending
    use the same function.
  - The worker sends due campaigns every ~30 s, logs each message in `marketing_messages`, and
    saves it in the chat history so the AI knows what a reply refers to.
- **Back in stock.** When a buyer asks to be told when something returns, the AI must call
  `notify_when_available` (`stock_alerts`); promising without calling it is forbidden by the
  rules. The buyer gets one message when stock comes back.
- **Refill reminders.** `businesses.refill_after_days` after delivery (0 = off), once per
  order, consented buyers only.
- **Results** (Dashboard › Campaigns): subscribers, opt-outs, messages sent, replies within 3
  days, and orders within 7 days of a message.

## Results and AI usage (`db/usage.sql`, `src/lib/results.ts`)

- **Dashboard › Results** (owner and manager), over 7, 30 or 90 days. All numbers are computed in SQL:
  - Sales through the AI.
  - Conversations.
  - Median reply time and % answered within a minute.
  - Messages **answered while the shop was closed** (from business hours and timezone).
  - Funnel: conversations → interested → ordered → approved.
  - How often a person stepped in.
  - Average rating and campaign results.
  - Top products and what buyers want (intents).
  - A daily chart and AI usage.
- The Overview shows the four headline numbers for perfume shops.
- **Usage** (`ai_usage_daily`, written by `AIReceptionist/receptionist/usage.py`) counts, per shop
  per day: AI replies, model calls, input/output tokens, memory updates and marketing messages.
  - Token counts come from the model's usage metadata and are close but not exact (one reply may
    make several model requests).
  - The page shows an estimated cost when `AI_COST_INPUT_PER_M` / `AI_COST_OUTPUT_PER_M` (USD per
    million tokens) are set.
  - The platform admin's business list shows 30-day usage per shop, the basis for pricing plans.
  - The scenario tests don't count usage.

## Shop modules (`db/modules.sql`)

Switched on per shop in **Settings › Modules** (`businesses.modules`); templates switch on the
ones that fit (e.g. Arabic & oud house → oils by measure, samples, gift wrapping). The AI only
gets a module's rules and tools while it is on.

| Module | What it does |
|---|---|
| **Oils by measure** | A size can be sold per ml, tola or gram (`catalog_variants.unit`, min/max per order, stock in units). "30 ml of Musk Tahara" → 30 × price per ml. Budgets are compared with the price of the smallest allowed amount. |
| **Samples & decants** | Sizes marked as samples; the AI offers them to buyers who are unsure about a scent or a full bottle's price. |
| **Gift wrapping** | `prepare_order(gift_wrap, gift_note)`; the fee (`businesses.gift_wrap_fee`) is added by `sales_order_totals`. |
| **Branches** | `branches` (name, address, phone, hours). For pickup the AI asks which branch; the order keeps `pickup_branch_id`. Stock is shared across branches for now. |
| **Wholesale** | `catalog_variant_tiers` ("10+ at 1,000 each"), applied by `sales_variant_price` before promotions. |
| **Custom blends** | The AI collects what the buyer wants, then `request_custom_blend` saves it to `custom_requests` and alerts the team. The team quotes in Orders, and the quote is sent to the buyer on Telegram. The AI never prices a blend. |

## What the owner can configure (`db/configurable.sql`)

Nothing about a shop's products, stages, wording or AI is fixed in code any more, except the safety rules below.

| What | Where (dashboard) | Stored in |
|---|---|---|
| Product fields (add, rename, turn off, how the AI uses each: filter / match / describe / hidden, headline) | Settings → Product fields | `attribute_definitions` (merged per shop by `business_attributes()`) |
| Customer stages and which events move a customer (lead, order placed, delivered, …) | Settings → Customer stages | `journey_stages` (shop → industry → default) |
| Chat mode (shop / listings) and payment flow (screenshot / on delivery) | Settings → Orders → Shop behaviour | `businesses.chat_mode`, `payment_flow` |
| Every message the bot sends, per language, AI translate | Settings → Bot messages | `bot_messages` (defaults synced from `shop_texts.py` when the worker starts) |
| Languages offered, currency name per language | Settings → Bot messages | `businesses.languages`, `currency_names` |
| The shop's own AI: model, fallbacks, temperature, own Google AI key (encrypted), tuning (history, results, album, memory delay, assistant limit) | Agent Studio → Configure | `agents.llm_*`, `businesses.ai_api_key`, `bot_settings` |
| Which dashboard pages show, their section and order (platform default per industry, owner override) | Settings → Menu | `nav_defaults`, `business_nav` (`db/menu.sql`) |
| Name, logo, accent colour and light/dark theme of the dashboard | Settings → Branding | `businesses.brand` (`db/branding.sql`) |
| Platform defaults for all of the above | Admin → System | `system_settings` |
| Which tools the AI may use | Agent Studio skills | `skills.enables_tools` |

AI assistant: the ✨ buttons next to fields (write a description or fill fields from a product photo, improve or translate a text) call `POST /api/ai/assist`. Suggestions are never saved automatically, never contain prices, phone numbers, payment details, stock or authenticity claims, and count against `assist_per_day`.

**Deliberately not configurable:** prices, stock, order status changes and discount limits (computed by database functions, never by the AI), the order status list, the "never invent facts" rules, and the owner-approval step for payments.

**Still fixed / known gaps:** Telegram is the only chat channel, Chapa is the only payment provider, phone number is the customer key, Amharic script checks are Amharic-specific, plan limits are in code, and the real-estate chat path is separate from the shop path.

### Deploying (environment)

`DATABASE_URL`, `SECRETS_KEY` (must be identical in Frontdesk and the worker; losing it makes stored bot tokens and shop AI keys unreadable), `INTERNAL_API_SECRET` (= `FRONTDESK_INTERNAL_SECRET` in the worker), `GOOGLE_API_KEY` (platform default AI key), `CHAPA_SECRET_KEY`, `APP_URL`, `SMTP_URL`, `ADMIN_EMAILS`. `.env.local` is not in git. Demo shop: `DEMO_OWNER_PASSWORD` (else random) when running `scripts/seed_fragrance_demo.py`. Back up the Postgres volume; models get retired, so check Admin → System → models now and then.

## Product data

Catalog item `details` (key/value) hold the scent facts the AI uses:

`Brand`, `Type` (Original designer / Arabic / Perfume oil / Inspired-by / Locally made),
`Inspired by`, `Family`, `Top notes`, `Heart notes`, `Base notes`, `Concentration`,
`Gender`, `Occasions`, `Longevity`, `Projection`.

Sizes, prices and stock are in Catalog › item › **Sizes & stock**. Every stock change is
written to `inventory_movements`.

## Setting up a shop

1. Sign up with the industry **Perfume & Fragrance**.
2. Add products to the Catalog, with their details and their sizes & stock.
3. In **AI Skills**, review the fragrance skills and fill in the details: your style,
   delivery and pickup, and answers to common doubts.
4. In **AI Agents**, set the agent's role to *Sales*, its goal to *Order*, and its name
   and greeting.
5. In **Settings › Telegram**:
   - Connect the bot (BotFather token).
   - Set the delivery fee, free-delivery threshold and payment instructions.
   - Press **Get link code** and send `/owner <code>` to the bot from your own
     Telegram. From then on, orders and screenshots arrive there with Approve / Reject
     buttons, and `/orders` lists what is waiting.
6. Start the worker: in `AIReceptionist`, run `.venv/Scripts/python.exe scripts/telegram_worker.py`.

## Demo shop and tests

```bash
cd ../AIReceptionist
.venv/Scripts/python.exe scripts/seed_fragrance_demo.py                      # create / refresh Addis Scent House
.venv/Scripts/python.exe scripts/seed_fragrance_demo.py --move-bot-from "Noah Real Estate"   # use an already connected bot
.venv/Scripts/python.exe scripts/sales_scenarios.py                          # all scenarios (uses the AI model)
```

The demo owner's local test login (email and password) is at the top of
`seed_fragrance_demo.py`.

The scenarios cover vague requests, budget limits, inspired-by honesty, out-of-stock
sizes, price objections, the owner's own alternatives, customer memory across conversations, human takeover by Telegram reply, promotions and capped discounts, delivery and ratings, campaigns with consent, oils by measure, samples, gift wrap and branches, wholesale, custom blends,
Amharic (Ge'ez, Latin letters, a whole order in Amharic), discount hand-off, and the full order flow:
cart → summary → Confirm → screenshot → a forged buyer approval refused → owner
approval → stock taken once → status lookup. The script removes everything it created.

## Known limits / next steps

- The Gemini free tier allows about 15 requests a minute. A busy shop needs a paid key.
  The worker retries once, then apologises to the buyer.
- `gemini-3.5-flash-lite` is fast and free. Its Amharic is understandable, but grammar
  sometimes slips. See the model comparison before a real pilot.
- The worker uses long polling. For production, switch to webhooks with Telegram's
  secret-token header.
- Voice calls don't use the shop tools yet. `shop_tools.py` is channel-neutral, so they can.
- Branches share one stock; per-branch stock is not built yet.
