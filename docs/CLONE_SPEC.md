# CallFlow AI — Clone Blueprint

Goal: rebuild the "Multi-Tenant AI Voice Receptionist SaaS" (CallFlow AI) from
the video **exactly** — same structure, pages, features and look — on top of
this `frontdesk` project. Customization (branding, Amharic, phone calls) comes
**after** the clone is complete.

- Source video: https://youtu.be/f61j4ExLAPs (2h 33m, Daulat Hussain / theblockchaincoders)
- This repo is that video's **starter file**; the finished source is sold separately.
- Everything below was taken from the video (screen + narration) on 2026-10-08.
  Items marked **(unseen)** were described but not shown on screen — design them ourselves.

---

## 1. Video chapters (for re-checking details)

| Time | Chapter | Time | Chapter |
|---|---|---|---|
| 0:00 | Introduction | 0:37:15 | Subscription |
| 0:01:47 | Live AI call | 0:40:25 | Company registration |
| 0:07:10 | Features demo (landing page) | 0:42:02 | Client portal |
| 0:10:05 | Sign in / sign up | 0:54:32 | New business setup |
| 0:10:31 | Dashboard | 0:58:53 | Admin panel |
| 0:11:56 | Analytics | 1:04:26 | AI voice call testing |
| 0:12:13 | Catalog | 1:12:26 | Starter file |
| 0:19:51 | Storefront | 1:13:32 | Final source code |
| 0:20:41 | Orders | **1:15:15** | **System design (folder walkthrough)** |
| 0:21:53 | Call log | **1:26:07** | **ENV** |
| 0:22:43 | Clients | 1:34:42 | Installation |
| 0:23:45 | Schedules | 1:36:52 | Testing live (fresh account walkthrough) |
| 0:24:30 | Customers | | |
| 0:25:04 | AI agents | | |
| 0:30:00 | Services | | |
| 0:35:31 | Website builder | | |

---

## 2. Product in one paragraph

Any business signs up, picks an **industry**, and gets AI voice receptionist
**agents** that know its services, products and FAQs. Customers talk to an
agent **in the browser** (website widget, storefront, hosted website) or use a
booking form. The agent answers questions, books appointments and captures
leads; everything lands in the business dashboard, and both sides get emails.
Customers get a **client portal**. The platform owner runs an **admin panel**
and earns from **plans** and a **website-builder subscription**.

### Roles
| Role | Where | Notes |
|---|---|---|
| Business owner ("agent") | `/dashboard` | One account can also be a client ("Active now as client"), switch via "Client Portal" / "Agent Dashboard" |
| Client | `/portal` | Auto-created when booking; login link emailed; can convert to business ("Active now") |
| Platform admin | `/admin` | Any email listed in `ADMIN_EMAILS` |

### Core loop
Customer talks to AI → AI calls tools (hours, services, catalog, availability) →
confirm-booking form in the voice panel → appointment saved → emails to client +
business → dashboard notification, call log with transcript & sentiment, lead if
the call ends without booking.

---

## 3. Tech stack — theirs vs. ours

| Concern | Theirs (video) | Ours (decision) |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript + Tailwind | Same (keep Next 15.5 here) |
| DB | Supabase Postgres + RLS, `supabase/schema.sql` (~1,370 lines) | **Local Postgres in Docker** (`db/schema.sql`), tenant scoping in API routes |
| Auth | Supabase Auth (email confirm) | **Own email/password + session cookie** (`src/lib/auth.ts`) |
| Voice | OpenAI Realtime (`gpt-realtime`) in the browser, tools in `src/ai/tools.ts` | **TBD**: browser Realtime clone (exact) vs. our Python LiveKit agent (adds phone calls) |
| Email | Resend (`lib/email/*`, dev override inbox) | Same approach; provider TBD |
| Payments | Stripe (platform plans + each business's own keys) | Same (Stripe test mode) |
| State | Zustand stores (`store/business.ts`, `store/voice.ts`) | Same |

---

## 4. Folder structure (as shown on screen)

```
src/
├─ ai/
│  └─ tools.ts                      REALTIME_TOOLS (function tools for the voice model)
├─ app/
│  ├─ (admin)/admin/
│  │  ├─ agents/  analytics/  appeals/  appointments/  businesses/  calls/
│  │  ├─ catalog/  dashboard/  login/  payments/  subscriptions/  system/  users/
│  │  └─ layout.tsx  page.tsx
│  ├─ (auth)/
│  │  ├─ login/  signup/
│  │  └─ layout.tsx
│  ├─ (catalog)/                     public catalog browsing + item detail (unseen contents)
│  ├─ (dashboard)/
│  │  ├─ dashboard/
│  │  │  ├─ agents/  analytics/  appointments/  catalog/  clients/  conversations/
│  │  │  ├─ faqs/  leads/  notifications/  orders/  patients/  services/  settings/
│  │  │  ├─ storefront/  subscription/  support/  website/  widget/
│  │  │  └─ error.tsx  loading.tsx  page.tsx
│  │  └─ layout.tsx
│  ├─ (portal)/
│  │  ├─ portal/
│  │  │  ├─ appointments/  bookings/  inquiries/  login/  purchases/
│  │  │  ├─ register/  reservations/  support/
│  │  │  └─ page.tsx
│  │  └─ layout.tsx
│  ├─ api/
│  │  ├─ admin/  appointments/  auth/  business/  catalog/  conversations/
│  │  ├─ dashboard/  listings/  me/  portal/  realtime/  store/  stripe/
│  │  └─ subscriptions/  user/  website/  widget/  widget-script/
│  ├─ blocked/                       suspended-account page + appeal form
│  ├─ sites/[slug]/                  hosted websites (website builder output)
│  ├─ store/                         public storefronts
│  ├─ widget-demo/  widget-test/
│  └─ layout.tsx  not-found.tsx  page.tsx   (page.tsx = landing page)
├─ components/
│  ├─ admin/  catalog/  dashboard/  portal/  subscription/
│  ├─ ui/                            card, select, modal, table, …
│  ├─ voice/
│  │  ├─ AppointmentConfirmForm.tsx  TranscriptPanel.tsx  VoiceOrb.tsx
│  │  └─ VoiceWidget.tsx  Waveform.tsx
│  └─ website/
│     ├─ ImageUploader.tsx  TemplateClarity.tsx  TemplatePulse.tsx  Templat…(3rd template)
│     └─ WebsiteSubscriptionModal.tsx
├─ constants/index.ts                app name/description, 60+ languages, DAYS_OF_WEEK, industry presets
├─ hooks/                            realtime voice hook
├─ lib/
│  ├─ email/
│  │  ├─ accountBlocked.ts  accountUnblocked.ts  appealNotifications.ts
│  │  ├─ appointmentConfirmation.ts  appointmentStatus.ts
│  │  └─ inquiryNotification.ts  reservationConfirmation.ts
│  ├─ supabase/                      (ours: db.ts, auth.ts instead)
│  └─ plans.ts  rateLimit.ts  resend.ts  utils.ts (formatPrice …)
├─ providers/BusinessProvider.tsx
├─ services/                         agents, appointments, business, catalog, conversation,
│                                    faq, notification, service, widget  (narrated)
├─ store/  business.ts  voice.ts
├─ styles/
├─ types/  database.ts  index.ts     (Business, Service, BusinessHours, CatalogItem …)
├─ validations/index.ts
└─ middleware.ts
supabase/schema.sql                  (ours: db/schema.sql)
index.html                           standalone page to test the embed script
.env.local  next.config.mjs  tailwind.config.ts  postcss.config.js  tsconfig.json  README.md
```

---

## 5. Database (schema.sql)

Tables **seen** in the Supabase table list (alphabetical, list was cut off after `conversations`):

`account_appeals`, `account_blocks`, `agency_websites`, `agent_services`, `agents`,
`analytics_events`, `appointments`, `business_hours`, `businesses`, `catalog_inquiries`,
`catalog_items`, `catalog_views`, `client_profiles`, `conversation_messages`, `conversations`

Also **seen in schema.sql**: `services`, `item_bookings` (with `scheduled_at`),
`item_orders` (section 23), `notifications`, `leads`.

**Expected but unseen** (needed by features): `faqs`/knowledge, `widgets`,
`subscriptions`/payments, `support_tickets` + `support_messages`,
`order_events` (tracking), `item_reservations`, admin `system_settings`.

Known columns:

- `businesses`: id, owner_id → auth user, name, slug (unique), phone, email, address,
  city, state, zip, website, logo_url, timezone (default `America/New_York`),
  currency (default `USD`), is_active, industry_id (default `other`), created_at, updated_at
- `agent_services`: agent_id, service_id (PK both) — which services each agent handles
- `catalog_items`: business_id, item_type, category, city, is_featured, storefront_enabled,
  status, price_type (`fixed` default; also range), …
  - `item_type` ∈ service, product, listing, package, class, consultation, membership,
    estimate, review, custom, event, appointment
- `item_orders`: item_id, business_id, buyer_email, buyer_name, buyer_phone,
  purchase_price, stripe_payment_intent_id (unique), payment_status
  (pending/paid/failed/refunded), status (pending/confirmed/cancelled/completed),
  notes, tracking_number, carrier, …
- `notifications.type` includes new_order, new_booking, new_appointment,
  appointment_cancelled, appointment_updated, …

Every table has RLS; public read policies for active services and catalog items.

---

## 6. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY
ADMIN_EMAILS=                      comma-separated admin emails
OPENAI_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_DEMO_BUSINESS_ID=      business used by the landing-page demo widget (optional)
OPENAI_REALTIME_MODEL=gpt-realtime
NEXT_PUBLIC_ENABLE_VOICE=true
RESEND_API_KEY=  RESEND_FROM_EMAIL=onboarding@resend.dev
RESEND_DEV_OVERRIDE_TO=            send ALL emails to one inbox in development
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=  STRIPE_SECRET_KEY=
NEXT_PUBLIC_WEBSITE_BUILDER_PRICE_USD=29
NEXT_PUBLIC_FREE_PLAN_NAME=Free … (plan names, prices, agent limits, booking limits)
```

### Plans
| Plan | Price | Agents | Bookings |
|---|---|---|---|
| Free | $0 | 1 | 5 |
| Pro | $49/mo | 10 | ~100 |
| Business | $199/mo (narrated "1.99") | Unlimited | Unlimited |
| Website builder add-on | $29/mo | — | — |

---

## 7. AI voice agent

- **Tools** (`src/ai/tools.ts`, `REALTIME_TOOLS`): `getBusinessHours`, `getServices`,
  catalog lookup, availability lookup, `createAppointment`(customer_name,
  customer_phone, customer_email, service, date/time, notes, budget) … (first ones seen on screen)
- **Agent settings**: name ("Rex – Sales Coordinator"), voice ("Echo – Male" etc.),
  personality (Friendly/Professional…), interruption sensitivity
  (High = "interrupt immediately" / Medium / Low), language (60+ incl. **Amharic**),
  greeting message, system prompt; step 2 = assign services
- **Agent templates per industry** (e.g. Receptionist, Website assistant, Inquiry,
  Legal, Medical "Clara", Real estate "Alexis", Business assistant "Alex"); activate with one click
- Agents only answer about their assigned services/catalog items; can hand over to other agents
- Booking ends with an **in-panel confirmation form** the caller must confirm
- Call results: transcript, duration, sentiment, outcome; unfinished calls → **lead**

---

## 8. Screens & features

Detailed per-screen spec: see APP_SPEC.md (from docs/demo-study/*).

### 8.1 Landing page (`/`)
Dark theme, red accent. Nav: logo "CallFlow AI", Features, How it works, Pricing,
Demo, Sign in, **Get Started**.
- Hero: badge "Powered by GPT-4o Realtime Voice", headline **"Your AI agent answers
  every call."** (2nd line red), sub-copy, buttons "Start Free — No Card Needed",
  "Watch Demo", avatars + 5 stars; right side animated glowing phone orb with
  floating chips ("Lead Qualified", "Appointment Confirmed", "Checking availability…",
  "Answered in <1s")
- Features: "Everything your business needs to capture every deal." — 6 cards:
  Instant Call Answering, Appointments Booked Automatically, Lead Qualification,
  Full Call Intelligence, Online Storefront, Enterprise Security
- Analytics showcase, How it works (create account → add business → configure AI →
  embed → manage), testimonials, integrations, pricing (Free/Pro/Business), CTA, footer
- Optional live demo widget (`NEXT_PUBLIC_DEMO_BUSINESS_ID`)

### 8.2 Auth
- Sign in: choose **business** or **client** login
- Sign up (business onboarding): business name, email, password, confirm →
  step 2: pick industry (Medical, Auto dealership, Salon, Fitness, Education,
  Home services, Real estate, Legal, Other…) → email verification

### 8.3 Business dashboard (`/dashboard`)
Layout: left sidebar (sections WORKSPACE / … / ACCOUNT), top bar (search,
"Client Portal" button, notification bell, business name menu), dark-red theme.
Labels change by industry (Clients ↔ Patients ↔ Test Drives…).

| Page | Features |
|---|---|
| Overview | KPIs: catalog items, total conversations, bookings, conversion rate, avg call duration; Conversation Trend chart (calls vs bookings); Today's Activity; bookings this week; catalog strip with photos; recent bookings; active agents |
| Analytics | Totals, conversion, charts |
| Catalog | Totals (items/active/inactive/storefront); filter by type; **Excel import** (template download + structure view); add/edit item: images (multiple), item type, title, description, category (industry presets), price (fixed/range), feature chips (presets + custom), type-specific fields (duration, parts included, warranty…), additional custom fields, assigned agent, flags: featured / storefront / AI access, **deposit amount** (services); activate/deactivate/delete; statuses active/inactive/sold |
| Storefront | Public link, totals (items, online, pending, revenue), item list, open storefront |
| Orders | Totals, list, status (pending/confirmed/completed), **tracking events** (title, location), confirm/complete; emails to buyer |
| Inquiries | Product questions from clients, reply |
| Call log | Each call: transcript, duration, sentiment, status; form bookings show "no conversation" |
| Leads | Generated from calls that didn't book |
| Clients / Test drives / Patients | Per-industry customer bookings: status, budget, reschedule, details |
| Schedules | Calendar of appointments; details; **mark cash payment** (amount) |
| Customers | Client accounts: portal account yes/no, booking counts, history |
| AI agents | Templates + custom; plan limit; preview; edit (see §7); assign services; **Test** page: live voice call or test booking form |
| Services | Industry-suggested list (search/filter/bulk add), custom service (name, description, duration, price type fixed/range/starting/call, price, free), edit/delete/activate |
| Knowledge (FAQs) | Industry-suggested Q&A by topic (getting started, appointments, pricing, qualification, hours, payment…), bulk add, custom (question, answer, category) |
| Widget | Auto-created per agent; name, agent, position, colors, greeting, light/dark, active; embed code: **script tag / React / HTML**; preview |
| Website | Builder ($29/mo): theme (dark/light/semi), primary/secondary colour, font, slug URL, agent; sections: branding/logo, hero (image, CTA), about, services, team, testimonials, partners, FAQ, contact (phone, email, address, hours, **map from coordinates**), footer; save → live at `/sites/[slug]` |
| Plan | Current plan, usage (agents, bookings), upgrade via Stripe |
| Notifications | New booking/order/inquiry etc.; filter; mark all read |
| Support | Tickets with clients and with admin; chat + file attachments |
| Settings | Business profile (name, email, phone, website, industry, address, timezone); business hours per day; **Stripe keys** (publishable + secret) to receive client payments; "Active now as client" |

### 8.4 Voice widget (on websites, storefront, product pages)
Floating red "Talk to AI" button → dark panel (bottom-right):
header (business name + status), tabs **Call** / **Book**;
Call: big red mic orb ("Tap to start"), live transcript bubbles, End button,
waveform; at the end an **AppointmentConfirmForm** to confirm.
Book: step form — service → date → time slot → details (name, email, phone,
budget, notes) → "Book appointment".

### 8.5 Public storefront & item pages
Storefront at `/store/...`; item page: gallery, featured badge, price
("$500/session"), feature tags, description; actions **Book & Pay Deposit**,
**Schedule**, **Ask a Question**; "Offered by" business card; floating Talk to AI.
Stripe checkout for deposits and purchases.

### 8.6 Client portal (`/portal`)
Sidebar: My Purchases (order tracking), My Appointments (pay cash/online,
reschedule → pending business confirmation, cancel), My Bookings (deposits),
My Inquiries (Q&A thread), Support (tickets + attachments), Browse Catalog
(all businesses, filter by industry/type/price), "Agent Dashboard" switch.
Registration from the emailed link; accounts created automatically at booking.

### 8.7 Admin panel (`/admin`)
Overview (users, businesses, revenue, subscriptions, calls, appointments,
recent activity), Users (view stats, **suspend with reason/message**),
Businesses (plan, details, agents), Subscriptions, AI agents, Calls,
Appointments, Catalog, Analytics, **Appeals** (suspended users submit documents
→ approve/reactivate), System (plans, general config, admin emails).
Suspended users only see `/blocked` with the appeal form.

### 8.8 Emails (both client and business, every action)
Account blocked/unblocked, appeal updates, appointment confirmation, appointment
status (rescheduled/cancelled/completed), inquiry notification/reply, reservation/
booking deposit confirmation, order placed/updated, support reply, client account invite.

---

## 9. Build plan (clone order)

Each phase ends with a working, tested app. Tick items as they land.

- [x] **Phase 0 — Foundation** (done 2026-10-08): restructure into route groups `(auth)`, `(dashboard)`,
      `(portal)`, `(admin)`, `(catalog)`; CallFlow dark-red theme + shared UI kit
      (card, select, modal, table); dashboard shell (sidebar, top bar); schema v2
      with the tables in §5
- [x] **Phase 1 — Landing page + auth** (done 2026-10-08; email confirmation steps deferred to Phase 4 emails): landing page (§8.1), business/client
      sign-in, onboarding with industry pick
- [x] **Phase 2 — Business setup** (done 2026-10-08; industry templates in src/constants/presets.ts, source-tagged video/designed): settings, business hours, industry presets
      (services, FAQs, agent templates), services, knowledge
- [x] **Phase 3 — AI agents + voice widget** (done 2026-10-09; browser → LiveKit → Python receptionist, Whisper + Gemini + Piper, see docs/SETUP.md): agents CRUD + templates + plan limit,
      agent↔services, realtime voice in the browser with tools, VoiceWidget
      (Call/Book tabs, transcript, confirm form), agent Test page
- [x] **Phase 4 — Bookings & CRM** (done 2026-10-09; emails go to local Mailpit, see docs/SETUP.md;
      design gaps filled by us: red clock action = "Mark as pending", lead cards with a status
      select, business-side cancel/reschedule emails; portal sign-up confirmation email moves to
      Phase 6): appointments from voice + form, call log with
      transcripts/sentiment, leads, clients/customers, schedules, cash payment,
      notifications, emails
- [x] **Phase 5 — Catalog & commerce** (done 2026-10-09; Stripe paths need the business's
      Stripe test keys to try — untested without them; design gaps filled by us: "Buy Now"
      checkout for fixed-price products, Storefront Inquiries/Bookings/Orders tabs with inquiry
      reply + email, delete confirmations, anonymous visitors may use the item-page forms): catalog items (images, Excel import),
      storefront, item pages, inquiries, orders + tracking, Stripe deposits/purchases
- [x] **Phase 6 — Client portal** (done 2026-10-09; client accounts confirm their email via a
      signed 24-hour link sent to Mailpit; bookings are matched to the account by email;
      design gaps filled by us: client picks the business for a support ticket, "Cash at
      visit" label until the business marks cash paid, /portal/reservations → My Bookings,
      online appointment payment needs a service price + the business's Stripe keys): auto-account on booking, portal pages, reschedule/
      cancel/pay, support tickets, browse catalog, business↔client switch
- [x] **Phase 7 — Widget & website builder** (done 2026-10-09; embed = script that adds an
      iframe running /embed/widget with microphone permission; $29 publish uses platform Stripe,
      or DEV_FREE_CHECKOUT=1 locally; design gaps filled by us: Bottom Left position, lower
      sections of Clarity/Pulse mirror Serenity, "Book…" buttons open the widget's Book tab,
      "Call Now" is a tel: link, Footer = tagline, unpublish keeps the paid period; widget
      "interactions" = opens): widget config + embed codes,
      3 website templates, `/sites/[slug]`, $29 subscription
- [x] **Phase 8 — Plans & admin** (done 2026-10-09; plan payments on the platform Stripe or the
      local DEV_FREE_CHECKOUT; booking limit = database trigger (Free 5 total, Pro 99 per
      30-day period); design gaps filled by us: limit-reached message (voice agent offers to take
      a message), "Cancel plan" keeps the period then drops to Free, Pro does not include the
      $29 website publish, Payments page, appeals detail + approve/deny/request-info with emails,
      /blocked page with appeal + documents, unsuspend, business deactivate/activate + owner
      banner): Stripe plans + limits, admin panel, suspension
      + appeals, `/blocked`
- [ ] **Phase 9 — Customize**: our branding, Amharic, real phone calls (Python
      LiveKit receptionist), Sweet Restaurant
      - 2026-10-13: Chapa replaces Stripe for every payment (plans in ETB: Pro 1,500,
        Business 5,000, Website Builder 800); Amharic voice via Addis AI in AIReceptionist.

## 10. Open decisions
1. **Voice engine** for the exact clone: OpenAI Realtime in the browser (paid, matches
   video) vs. Gemini Live (free tier) vs. our LiveKit Python agent.
2. **Email provider** in development (Resend free tier vs. local mail catcher).
3. Product name/branding — the clone uses "CallFlow AI" only as a placeholder; pick our own
   before anything goes public.
