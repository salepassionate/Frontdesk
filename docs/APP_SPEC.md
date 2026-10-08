# CallFlow AI — Application Spec (per screen)

Single reference for building the clone page by page. Consolidated from the frame-by-frame
video notes in `docs/demo-study/01…07-*.md` (cited as **S01…S07 §n**) and the blueprint
`docs/CLONE_SPEC.md` (cited as **CS §n**; folder/route names follow it).

Conventions
- Labels in "quotes" are exact on-screen text. `{Term}` = industry-dependent word (see §1.4 / §8).
- **(not shown in video — design needed)** = the notes say it was never shown / unreadable.
- Demo data (CarFix, User One, Health Care) is quoted only to show formats.
- Recordings were made at different points in time (plan FREE→PRO, counts 3→5 catalog items, etc.).
  Numbers differ between segments; that is not a conflict. Real conflicts are flagged **Variant:**.

---

## 1. Overview

### 1.1 Product
Multi-tenant AI voice receptionist. A business signs up, sets an **industry**, adds catalog
items / services / FAQs, activates **AI agents**, and exposes them via a **voice widget**
(embed script, hosted website `/sites/{slug}`, storefront `/store/{slug}`, public catalog item
pages). Callers talk in the browser (OpenAI Realtime voices) or use booking forms. Bookings,
orders, deposits, inquiries, tickets land in the business dashboard; clients get a **client
portal**; the platform owner has an **admin panel**. Emails sent via Resend (sender
"onboarding" = `onboarding@resend.dev`); auth emails from Supabase Auth (S05 §10d).

### 1.2 Roles
| Role | Area | How they get in | Notes |
|---|---|---|---|
| Public visitor | `/`, `/sites/{slug}`, `/store/{slug}`, `/catalog`, `/catalog/{id}` | none | Can talk to AI, book via widget without an account (S05 §10) |
| Business owner ("Agent") | `/dashboard/*` | `/login` | Same email may also be a client ("Client Portal Active", S04 §10). Sidebar business card shows plan pill |
| Client | `/portal/*` | `/portal/login`, `/portal/register` (email confirm) | Bookings linked by email; can "Activate Now" to become a business (S05 §12) |
| Platform admin | `/admin/*` | email listed in env `ADMIN_EMAILS` | Same person may also own a tenant (CarFix). No admin link in tenant UI; reached by typing URL (S06 §8, §10) |
| Suspended user | `/blocked` | redirected after suspension | Appeal form (S06 §10c) — page itself **(not shown in video — design needed)** |

### 1.3 Design system
**Dashboard / portal / admin (dark)** (S02 §5, S01 §2b)
- Page bg near-black `#0b0b0f`; cards `#131318`–`#141418`, 1px border `#1f1f26`/`#222`, radius 14–16px.
- Primary crimson `#dc2626`, dark red `#991b1b`; primary buttons = horizontal gradient crimson→`#7f1d1d`/`#3b0a0a`, white text, soft red glow.
- Accent colours for metrics: green `#22c55e`, orange `#f97316`, purple `#a855f7`, blue `#3b82f6` (Client Portal button), amber `#f59e0b` (Featured), indigo (Reschedule, Portal Account badge).
- Typography: Inter-like sans; headings bold white; labels small UPPERCASE letter-spaced grey `#6b7280`; numbers bold; monospace for IDs, column names, env names.
- Icons: lucide-style outline icons; "icon tile" = small rounded square, tinted bg of the icon colour.
- Inputs: slate-blue-grey fill (`#1f2433`-ish), radius 8–10px; focus = 1–1.5px crimson border + red glow. Selects are **native `<select>`** (OS dropdown).
- Status pills: rounded-full tinted bg + coloured text (some outline style e.g. "● confirmed" white outline).
- KPI card: 3px coloured (sometimes gradient) top border, icon tile, big number (~30px), grey label.
- **Toasts**: bottom-right dark card, green check-circle icon, message (optional 2nd line), "×", red bottom accent/progress line.
- **Modals**: centered dark card, rounded 16px, thin gradient line on the top edge (red→green, green→red or red→green→red), dimmed + blurred backdrop, "×" close top-right; footer "Cancel" (ghost) + primary (red).
- **Drawers**: right slide-over (~360px) with red gradient header band (Test Drive Details, S03 §5).
- **Loading**: skeleton cards (4 small + 1 big) on dashboard pages; centered red spinner on portal pages; "Loading…" text in some places.
- Sidebar bg: near-black fading to dark-red/maroon gradient at bottom; active item = dark-red translucent fill (radius 10px), 1px red border, 3px bright red bar at far left.

**Marketing landing (dark)** (S01 §5): bg `#0a0a0d` with red radial glows; serif display headings (Georgia/Instrument-Serif-like, bold, white) with 2nd line/keywords crimson (`#e11d48`/`#dc2626`); body Inter grey; buttons crimson→dark-red gradient, radius ~10px, glow; cards `#121216`, radius ~16px; eyebrows small uppercase letter-spaced crimson.

**Light areas**: tenant websites (Clarity/Serenity templates), public storefront body (blush `#fdf0ef`), light widget variant (white/pink), "Example Excel Format" modal (white), emails (light pink page, dark-red→black gradient header band).

**Dark public pages**: `/catalog` marketplace, `/catalog/{id}` item page, Pulse template, auth pages.

### 1.4 Terminology that changes by industry (S04 §10a, S06 §1–2)
| Slot | Auto Dealership | Medical & Healthcare | Other Business (default) |
|---|---|---|---|
| Appointments sidebar item / page title | "Test Drives" | "Appointments" | "Appointments" |
| Customers sidebar item / page title | "Customers" | "Patients" | "Clients" |
| Booking button / success | "Book Test Drive" / "Test Drive Booked!" / "Test Drive Confirmed!" | not shown | not shown |
| Agent Studio sub-tab, manual form | "Book Test Drive" / "+ New Test Drive" | not shown | not shown |
| Customers stat / subtitle | "TOTAL TEST DRIVES", "click to expand test drive history" | "TOTAL APPOINTMENTS", "2 unique patients · click to expand appointment history" | not shown |
| Drawer | "Test Drive Details", "TEST DRIVE", "TEST DRIVE STATUS" | not shown | not shown |
| Emails / notifications | "Test Drive Confirmed — {Business}", "New Test Drive Booked" … | not shown | not shown |
| Website Serenity CTA | "Book Test Drive →", "📅 Schedule a Test Drive" | not shown | Clarity shows "Book an Appointment →" |
| Catalog item types / categories / features / detail keys | see §8.3 | not shown | not shown |

Also driven by industry: Service Catalog templates, FAQ templates, AI agent templates (§8).
Non-auto wording for all the strings above is **(not shown in video — design needed)**; build a
term map per industry. Note the generic widget idle greeting and the Rex greeting are not
industry-matched (car-dealer wording on a repair shop, S01 §1b).

---

## 2. Route map

| Route | Page | Source |
|---|---|---|
| **Public** | | |
| `/` | Marketing landing | S01 §5, S06 §11, S07 §5 |
| `/sites/{slug}` (e.g. `/sites/carfix`, `/sites/health-care`) | Tenant website (Clarity / Pulse / Serenity) + voice widget | S01 §1, S04 §4c–5, S07 §1 |
| `/store/{slug}` (e.g. `/store/carfix-paqk`) | Public storefront (light) | S03 §1a |
| `/catalog` | "Explore Services & Products" marketplace (all businesses) | S05 §7, S07 §4a |
| `/catalog/{uuid}` | Public item page + item-scoped light widget | S01 §4, S05 §8, S07 §4b |
| `/blocked` | Suspended account page + appeal form | CS §4, S06 §10c — **(not shown in video — design needed)** |
| `/widget-demo`, `/widget-test` | folders only | CS §4 — **(not shown in video — design needed)** |
| `/api/widget-script` | embeddable widget script | S04 §3a |
| **Auth** | | |
| `/login` | Business sign-in | S01 §6, S02 §1 |
| `/signup` | Business sign-up | CS §4/§8.2 — **(not shown in video — design needed)** |
| **Business dashboard** (sidebar order) | | |
| `/dashboard` | Overview (filled / setup-required / empty) | S01 §2b, S02 §2, S05 §12a, S06 §3 |
| `/dashboard/analytics` | Analytics | S02 §3 |
| `/dashboard/catalog` | Catalog list | S02 §4 |
| `/dashboard/catalog/new` | Create Catalog Item | S02 §4h |
| `/dashboard/catalog/{uuid}` | Item Detail (+ Edit modal) | S02 §4f–g |
| `/dashboard/storefront` | Storefront Management | S02 §4j, S03 §1 |
| `/dashboard/orders` | Orders | S03 §2 |
| `/dashboard/conversations` | Call Log | S03 §3, S07 §2c |
| `/dashboard/leads` | Leads | S03 §4, S07 §2e |
| `/dashboard/appointments` | {Term} (Test Drives / Appointments) | S03 §5 |
| `/dashboard/appointments/schedule` | Schedule (calendar) | S03 §6 |
| `/dashboard/customers` | Customers / Clients / Patients | S03 §7 (URL not confirmed; CS folder has `clients/` and `patients/`) |
| `/dashboard/agents` | AI Agents | S03 §8, S06 §4, S07 §3a |
| `/dashboard/agents/{id}` | Agent Studio (Configure / Test Live) | S03 §8c, S07 §3b |
| `/dashboard/services` | Services | S04 §1, S06 §5 |
| `/dashboard/faqs` | Knowledge Base | S04 §2, S06 §5 |
| `/dashboard/widget` | Widget | S04 §3 |
| `/dashboard/website` | Website Builder | S01 §2a, S04 §4, S06 §6, S07 §2a |
| `/dashboard/subscription` | Plan & Billing | S04 §6 |
| `/dashboard/notifications` | Notifications | S04 §8, S07 §2f |
| `/dashboard/support` | Support Tickets | S04 §9, S06 §9 |
| `/dashboard/settings` | Business Settings (3 tabs) | S04 §10, S06 §2 |
| **Client portal** | | |
| `/portal` | redirects (to login if signed out: `/portal/login?redirect=%2Fportal`) | S05 §10 |
| `/portal/login` | Client Portal sign-in | S05 §10a |
| `/portal/register` | Create client account → "Check your email" | S05 §10b–c |
| `/portal/purchases` | My Purchases | S05 §3 |
| `/portal/appointments` | My Appointments (default landing) | S05 §2, §11 |
| `/portal/bookings` | My Bookings (deposits) — route inferred | S05 §4 |
| `/portal/inquiries` | My Inquiries | S05 §5 |
| `/portal/support` | Support (My Tickets) | S05 §6 |
| `/portal/reservations` | folder only | CS §4 — **(not shown in video — design needed)** |
| **Admin** | | |
| `/admin` → `/admin/dashboard` | Platform Overview | S06 §10b |
| `/admin/login` | Admin login (seen in browser history only) | S06 §10 — **(not shown — design needed)** |
| `/admin/users`, `/admin/users/{id}` | Users + detail (suspension) | S06 §10c |
| `/admin/businesses`, `/admin/businesses/{id}` | Businesses + detail | S06 §10d |
| `/admin/subscriptions` | Subscriptions | S06 §10e |
| `/admin/payments` | Payments | S06 §10f — **(not shown — design needed)** |
| `/admin/agents` | AI Agents | S06 §10g |
| `/admin/calls` | Call Logs | S06 §10h |
| `/admin/appointments` | Appointments | S06 §10i |
| `/admin/catalog` | Catalog | S06 §10j |
| `/admin/analytics` | Analytics | S06 §10k |
| `/admin/appeals` | Appeals | S06 §10l |
| `/admin/system` | System Settings | S06 §10m |

---

## 3. Screens

### 3.A Public

#### A1. Landing page `/` (S01 §5, S06 §11, S07 §5)
Purpose: marketing + sign-in/sign-up entry + live demo widget.
- **Sticky nav** (dark translucent + bottom border on scroll): logo tile (red rounded square, house icon) + "Call**Flow** AI" ("Flow" red); anchor links "Features · How It Works · Pricing · Demo"; right "Sign in" (→ `/login`) and "Get Started →" (red gradient).
- **Hero** (2 cols, full viewport):
  - Pill "● POWERED BY GPT-4O REALTIME VOICE" (dark-red tint, red dot).
  - H1 serif: line 1 white "Your AI agent"; line 2 crimson **typewriter rotating phrase** with blinking caret: "never misses a call.", "answers every call.", "books appointments…", "captures every lead." (types & deletes char by char; full list may be longer).
  - Sub: "CallFlow AI answers every inquiry, qualifies leads, and books appointments automatically — so your team focuses on closing deals, not answering phones."
  - Buttons "Start Free — No Card Needed →" (red, glow) and "▶ Watch Demo" (dark outlined, red play icon).
  - Social proof: 4 overlapping avatars "SM" "JL" "MR" "DC", ★★★★★ amber, "Built for clinics, salons, dealers, agencies & more"; divider; red lock "SOC 2 Type II". Chevron-down scroll hint.
  - Right: animated orbital/network graphic — grid of nodes + lines; centre glowing red circle with phone icon + "● LIVE" pill (pulsing). Surrounding icon nodes with uppercase labels (ANY INDUSTRY, STOREFRONT, SECURE, SERVICES, ANALYTICS + calendar/chat/users nodes; S06 also read CALLS, INSTANT); highlighted node rotates. Floating glass chips: "⚡ Answered in <2s — GPT-4o Realtime voice"; "👥 Lead Qualified — Budget $800k · 3 beds" (amber); "✓ Appointment Confirmed — Sat 2pm · Oak Street · Sarah" (green). Under centre: red waveform bars + rotating status pill ("● Answering inquiry...", "● Checking availability...", "Answering questions...").
  - **Variant:** chip text "<1s" (S07, CS) vs "<2s" (S01, S06); lead chip "$800k" (S01) vs "$500k" (S06). Use "<2s"/"$800k" (S01 most detailed); either is fine.
- **Stats band** (lighter strip, 4 cols, serif numbers, count-up animation): "12" Industries Supported · "0" Missed Calls · "24/7" Calls Answered · "30s" Setup Time.
- **Features** (`#features`): eyebrow "PLATFORM FEATURES"; H2 "Everything your business / needs to **capture every deal.**"; sub "From the first ring to a confirmed booking — CallFlow AI handles the entire customer acquisition funnel while your team focuses on what they do best." 3×2 cards (red icon tile, title, grey text, watermark number 01–06, hover lift/glow):
  1. Instant Call Answering (phone) — every call answered in under 2 seconds, day or night; no missed calls/voicemails/lost customers.
  2. Appointments Booked Automatically (calendar) — checks live availability; books appointments, consultations, test drives or visits — whatever your business calls them.
  3. Lead Qualification (users) — asks the right questions for your industry; captures every lead and callback request.
  4. Full Call Intelligence (bar chart) — transcripts, sentiment, bookings and leads delivered to your dashboard the moment the call ends.
  5. Online Storefront (globe) — branded catalog page; customers browse, inquire, book and buy any time.
  6. Enterprise Security (shield) — row-level isolation and encrypted keys; each business's data separated.
- **How It Works** (`#how-it-works`, lighter bg): eyebrow "QUICK SETUP"; H2 "From zero to live in 30 minutes."; sub "No engineering required. No API keys to manage. Just your business details and you are ready." 4 steps joined by a red gradient line; each outlined red-glow icon, "STEP 0X", title, text: 01 Add Your Business (building) — pick your industry, then add services, pricing, catalog items and opening hours; 02 Configure Your AI Agent (headset) — choose a voice, language and personality, brief the AI; 03 Embed on Any Site (globe) — two lines of code; WordPress, Webflow, any custom site; 04 Watch Leads Flow In (trending-up) — every inquiry captured, qualified, delivered as a ready-to-close lead.
- **Testimonials**: eyebrow "CLIENT RESULTS"; H2 "Businesses that never / **look back.**"; right "4.9/5" ("/5" crimson), ★★★★★, "Every industry". 3 cards (thin red gradient top line; 5 stars; italic quote; metric pill; initials avatar + name + role):
  - "We used to lose weekend calls to voicemail. Now every call is answered and our bookings went up within the first month." — "2× weekend bookings" — SM Sarah Mitchell, Owner · Auto Repair Shop
  - "Clients can't tell it's AI. The voice is natural, it knows our services and prices, and it books appointments around the clock." — "+40% new appointments/month" — JL James Lin, Clinic Manager · Dental Clinic
  - "It answered a call at 11pm on a Saturday and booked the customer straight into Monday morning. It pays for itself." — "24/7 calls answered" — MR Maria Rivera, Founder · Salon & Spa
- **Live Demo** (`#demo`): eyebrow "LIVE DEMO"; H2 "Talk to the AI / **right now.**"; sub "Click the phone widget in the bottom-right. Ask about services, pricing, or book an appointment. No login required." 4 suggestion rows (red chat icon, italic): "What services do you offer?", "How much does it cost and how long does it take?", "Can I book an appointment for this Saturday?", "Which areas do you cover?"; button "📞 Launch Demo Widget" (opens demo widget; business = env `NEXT_PUBLIC_DEMO_BUSINESS_ID`, CS §6). Right: code window (mac dots, filename "index.html"): `<!-- 1. Load the widget -->` `<script src="https://app.estatecall.ai/widget.js" />` `<!-- 2. Initialize -->` `<script> CallFlow.init({ businessId: "your-business-id", position: "bottom-right" }) </script>`; footer strip "Works on any website · No server setup · Live in 30 seconds".
- **Pricing** (`#pricing`): eyebrow "PRICING"; H2 "Simple, honest pricing."; sub "Bring your own OpenAI key. We handle everything else." Cards — see §9. Below: "Questions? hello@estatecall.ai".
- **Final CTA**: phone icon tile; H2 "Stop losing customers / to voicemail."; sub "Answer every call, 24 hours a day — for any kind of business. Setup takes 30 minutes — no engineering required."; "Get Started Free →" + "Sign In"; micro "No credit card required · Free plan available · Live in 30 minutes".
- **Footer**: logo + "Estate**Call** AI" (template leftover — clone should say CallFlow AI), tagline "AI voice agents for every business. Never miss a call. Never miss a booking.", social buttons Twitter/LinkedIn/Instagram; columns PRODUCT (Features, Pricing, Integrations, Changelog), COMPANY (About, Careers, Blog, Press), LEGAL (Privacy Policy, Terms of Service, Cookie Policy); bottom "© 2026 CallFlow AI. All rights reserved." · green dot "All systems operational" · Privacy Policy · Terms of Service. No Integrations section on page.
- Actions: Sign in/Sign In → `/login`; Get Started / Start Free / Get Started Free → sign-up (**not shown — design needed**); Watch Demo target not shown.
- Data used: optional demo business id. Created: none.

#### A2. Tenant website `/sites/{slug}` (S01 §1, S04 §4c–5, S06 §6, S07 §1)
Purpose: hosted business site generated by Website Builder (A-section content = §3.C Website Builder fields). Browser tab title = hero headline. Embeds the voice widget (§3.E) bound to the site's "AI AGENT"; widget theme is independent of the template.

**Clarity** ("Clean · Minimal · White", light, bg `#faf6f6`) — S01 §1, S06 §6
- Nav (white, thin border): logo tile + business name (dark-red bold); links Services · About · Team · Contact; dark-red pill "📞 (555) 123-4567".
- Hero: pill "Now Accepting New Clients"; H1 "Expert Service, / Exceptional Results"; paragraph; "Book an Appointment →" (dark-red) + "Call Now" (outlined); divider; stats "10+" Years Experience, "3k+" Clients Served, "98%" Satisfaction; right rounded (~16px) hero photo (placeholder "Upload hero image in editor").
- Next: eyebrow "WHAT WE OFFER" + H2 "Our Services". Remaining sections **(not shown — design needed; mirror Serenity sections)**.

**Pulse** ("Bold · Dark · Modern") — S04 §4c, S06 §6
- Nav dark-navy gradient: red square logo (pulse icon) + name; links Services · About · Team · Testimonials · Contact; red pill "📞 Call Now".
- Hero dark maroon/black: pill "● NOW ACCEPTING CLIENTS"; huge white headline; grey sub; "Book an Appointment →" (red) + "📞 Call Now" (outlined); stats "10+ Years Experience · 3k+ Clients Served · 98% Satisfaction"; right tall image card (placeholder heart + "Upload hero image") with floating chips "AI Voice Assistant / ● 24/7 Available" and "Quick Booking / Same day available". Lower sections **(not shown — design needed)**.

**Serenity** ("Warm · Soft · Elegant", cream `#f7f3f0`) — S04 §4c, S07 §1a (fully seen)
- Nav white: round logo + name; links Services · About · Team · Reviews · Contact; dark-red pill "📞 (555) 123-4567".
- Hero: pill "★ Trusted by thousands of clients"; H1; sub; "Book Test Drive →" (industry label) + "View Services"; stats "10+ Years Experience · 3k+ Happy Clients · 98% Satisfaction"; right rounded (~24px) photo + stacked cards "AI Voice Assistant / 24/7 instant booking & guidance", red "A+ / Accreditation Rating", "★★★★★ 'Best care I've ever received'".
- Sections: "WHAT WE OFFER / Our Specialties / Comprehensive services delivered with warmth and precision by our dedicated team." (service cards: emoji tile, name, description, footer duration left + red price right); About (floating "3k+ Clients served" chip; mission, story, about photo, trust badges); "OUR TEAM / Meet Our Team / Our agents bring warmth, expertise, and dedication to every transaction." (cards with pink top half + initial circle, red role, bold name, bio); "CLIENT STORIES / Words from Our Clients" (5 stars, italic quote, initial avatar, name, client type); "OUR PARTNERS & LENDERS" (white pills with ✓); FAQ accordion (chevron circles); "GET IN TOUCH / We'd Love to Hear from You / Reach out to schedule a visit or ask us anything — our friendly team is always here." (contact cards PHONE/EMAIL/ADDRESS/HOURS + "📅 Schedule a Test Drive" full-width button; map card right — empty state pin + "Add Google Maps embed URL in contact settings"); dark-brown footer (logo, name, italic tagline "Your trusted partner for exceptional service.", links Services/About/Contact, "© 2026 Your Business · All rights reserved").
- What "Book…"/"Schedule…"/"Call Now" buttons do on the site **(not shown — design needed; presumably open the widget Book tab / tel: link)**.

#### A3. Public storefront `/store/{slug}` (S03 §1a) — light
- Header band: dark maroon gradient; left column (~560px): red rounded avatar with business initial ("C", 64px), business name (white bold ~26px), globe + display domain "store.callflowai.com/{slug}", search input "Search {Business}'s offerings...".
- Body blush bg. Section "☆ FEATURED": featured cards (white, rounded 14px, warm border + shadow, ~540px): image with item-type label top-left ("Service") + orange "☆ Featured" pill top-right; title; 2-line clamped description; feature chips (pink pill, red text); divider; price (dark-red bold) + "Inquire" (light pink, message icon) + "Book" (solid purple `#6d28d9`, calendar icon). Card links to `/catalog/{uuid}`.
- Section "🏷 ALL OFFERINGS (n)" + grid. **Variant/bug:** demo showed "(0)" and empty with 5 active items — build it to list all storefront-enabled items.
- Where "Inquire"/"Book" lead **(not shown — design needed; likely Ask a Question / Schedule modals of A5)**.

#### A4. Marketplace `/catalog` (S05 §7, S07 §4a) — dark, no sidebar
- Top bar: house icon + "CallFlow AI"; right "Agent Login" (red; → `/dashboard`, or login if not authenticated).
- Heading "Explore Services & Products" / "{n} items available" (no matches: "No items match your filters"; fetching: "Loading items…" + 6 skeleton cards).
- Left sticky filter card: "FILTERS"; "SEARCH" (placeholder "Title, category..."); "INDUSTRY" single-select list with emoji: 🌐 All Industries, 🏠 Real Estate, ⚖ Legal Services, 🏥 Medical & Healthcare, 🚗 Auto Dealership, 💇 Salon & Spa, 💪 Fitness & Wellness, 📚 Education & Tutoring, 🔧 Home Services, 🛡 Insurance, 🏨 Hospitality & Travel, 🛍 Retail & Shopping, 🏢 Other Business; "CATEGORY" select "All Categories"; "ITEM TYPE" list All Types / Services / Products / Listings; "PRICE RANGE" Min / Max; "Apply Filters" (red, full width).
- Active filters as removable chips above grid ("⚖ Legal Services ×", "Product ×").
- Cards (3/row): image with type badge top-left ("⚙ Service" blue, "⬢ Product" purple) + orange "Featured" top-right; category uppercase with tag icon; bold title; 2-line description; red price; small logo + "{Business} · {City}"; red gradient "View Details ↗" → `/catalog/{uuid}`.
- Empty: red ring-× icon, "No items found" / "There are no services, products, or listings that match your current filters." + "Clear All Filters".
- Data: storefront-enabled items from ALL businesses.

#### A5. Public item page `/catalog/{uuid}` (S01 §4, S05 §8, S07 §4b) — dark
- Top bar: "← Back to Catalog" (red); right red tag tile + "CallFlow AI".
- Left: hero image (rounded) with "☆ Featured" (amber) and status pill "active" (orange); 3 thumbnails (selected red border); clicking hero → fullscreen with "1/3 · Click to expand" (S07 §5). Detail card: price "$500/session" (red, ~32px), title, chips category (red tint) + type ("Service", blue tint); feature pills (red tint, ✓); "ABOUT THIS ITEM" + description.
- Right card: price + "Per Session"; buttons "💳 Book & Pay Deposit · $50" (shown when deposit set; red tint), "📅 Schedule" (red tint), "💬 Ask a Question" (grey). Info boxes: "🎙 AI Agent available — use the phone button at the bottom-right"; "💳 Secure Deposit via Stripe — Pay $50 to reserve your spot. Confirmed within 1–2 business days."; "📅 Book an Appointment — Select a date that works for you. Confirmation sent by email."
- "OFFERED BY" card: logo tile, business name, "City, State", phone, email (red links).
- Floating "Talk to AI" launcher → light item-scoped widget (§3.E2).
- **Book & Pay Deposit modal** (S05 §8a, §11f): header "Book & Pay Deposit" / "$50.00 Deposit · {Item}"; info "Pay a **$50.00** deposit to book **{Item}**. The business confirms within 1–2 business days."; name/email/phone prefilled from client account (name may be empty → "Full name *"); "💳 Continue to Payment →" → "Preparing secure checkout…" spinner → embedded Stripe Payment Element (dark): note "💳 Secured by Stripe · Deposit may be refundable if booking is not confirmed."; "BILLING DETAILS" name, "Address line 1 *", "City *" | "Postal code", country select ("United States"); "Card number", "Expiration (MM/YY)" | "Security code", "Country"; "💳 Pay Deposit · $50.00" → "Processing…" (Stripe 3-D Secure test challenge may appear); "← Back". Success: red check, "Booking Confirmed!", "Deposit paid. Check your email for details. The business will be in touch within 1–2 business days.", "Ref: pi_…" (PaymentIntent id), "View My Bookings" (→ `/portal/bookings`) + "Close". Payment goes to the **tenant's** Stripe keys.
- **Schedule an Appointment modal** (S05 §8b, §11f): header "Schedule an Appointment" / item; "Schedule an appointment for **{Item}**. You'll receive a confirmation email."; prefilled name/email/phone; "PREFERRED DATE *" native date input; "SELECT TIME *" 3-col grid of 30-min slots across business hours (e.g. 9:00 AM … 5:30 PM), appears after a date is chosen, booked slots removed; "Additional notes (optional)" textarea; "📅 Confirm Appointment" (dim until slot) → "Scheduling…". Success: "Appointment Scheduled!", "Thursday, October 15 at 12:30 PM", "Confirmation sent to {email}", "Done". Creates a "General Appointment" (no service), Interest = item.
- **Ask a Question modal** (S05 §8c): header "Ask a Question" / item; prefilled name/email/phone; textarea prefilled "Hi, I'm interested in {Item}. Could you provide more details?"; submit → "Sending…" (idle label not captured — design: "Send Inquiry"). Success: "Inquiry Sent!", "The business will reply to **{email}** shortly.", "Done".
- Whether these modals require a client login when visitor is anonymous **(not shown — design needed)**; in the demo the visitor was a signed-in client.

### 3.B Auth

#### B1. Business login `/login` (S01 §6, S02 §1, S06 §8)
- Split screen. **Left** (~50%, dark, bottom green→red glow): logo + "Call**Flow** AI" / "AI Voice Receptionist Platform"; H1 "Your business's / **AI receptionist** (green→red gradient text) / never sleeps."; sub "Handle client calls, book appointments, and capture leads automatically — for any service business."; 3 rows: "Never miss a client inquiry — AI answers 24/7, even after office hours" (phone), "Auto-book appointments & services — Clients schedule while they talk" (calendar), "Real-time analytics — Track calls, leads & conversions" (chart); bottom "SSL Secured · 99.9% Uptime".
- **Right** card (red top border): "Welcome back" / "Sign in to your CallFlow AI account"; "Email address"; "Password" (eye toggle); "→ Sign In" (full-width gradient `#b91c1c`→`#3b0a0a`); "LOOKING FOR:" "🏠 Client Portal" (blue tint → `/portal/login`) + "Create Account" (red tint → sign-up).
- Loading: button dims, spinner replaces arrow, inputs disabled. Success → `/dashboard`. No "Forgot password", "Remember me" or social login.
- Admin emails log in here too and can then open `/admin`.

#### B2. Business sign-up `/signup` — **(not shown in video — design needed)**
CS §8.2 (narration): business name, email, password, confirm → step 2 pick industry → email verification. The demo instead showed new businesses created via portal "Activate Now" (Flow 9) with defaults (industry Other Business, name = user name).

#### B3. Client Portal sign-in `/portal/login` (S05 §10a)
- Centered: red house icon tile; "Client Portal" / "Sign in to manage your appointments". Card: "Email Address" (mail icon), "Password" (lock, eye), "Sign In" (red gradient). "New here? **Create a client account**" (→ `/portal/register`); "OR" divider; ghost "🔒 Agent / Dashboard Login" (→ `/login`). Honors `?redirect=`.

#### B4. Create client account `/portal/register` (S05 §10b–c)
- "Create your account" / "Access your appointments & bookings"; "Full Name" (placeholder "Jane Smith"), "Email Address" ("you@example.com"), "Password" (eye); "Create Account"; "Already have an account? **Sign in**".
- Success state (same route): red check, "Check your email", "We sent a confirmation link to **{email}**. Click the link to activate your account and access your client dashboard."; box "WHAT TO EXPECT": 1 "Check your inbox (and spam folder)", 2 "Click the "Confirm your email" link", 3 "You'll be taken directly to your appointments dashboard"; "Back to login".
- Confirmation email (Supabase default) → link opens `/portal/appointments`. Past bookings with that email appear automatically.

### 3.C Business dashboard

#### C0. Shell (S01 §2b, S02 §2a–b, S04 §6, S05 §12)
- **Sidebar** (~245px): brand row (red tile, building icon) "Call**Flow** AI" + caption "AI PLATFORM" (faint circuit pattern behind). Business card: gradient avatar with 2-letter initials ("CA", "HE", "US"), name, plan pill ("FREE" grey outline / "PRO" red outline) + red status dot, red pulse icon right. Not present for a user without a business (shows "My Business" chip in top bar).
- Groups and items (lucide icons):
  - **OPERATIONS**: Overview (layout-grid), Analytics (bar-chart), Catalog (package), Storefront (store), Orders (shopping-bag), Call Log (message-square), Leads (user-plus), **{Appointments term}** (calendar, chevron ">" → child **Schedule**), Schedule, **{Customers term}** (users).
  - **TOOLS**: AI Agents (bot), Services (clipboard), Knowledge (help-circle), Widget (`</>`), Website (globe).
  - **ACCOUNT**: Plan (sparkles), Notifications (bell + red count badge), Support (headset), Settings (gear).
  - Footer "Sign Out" (log-out icon). When Schedule is active, the parent stays highlighted too.
- **Top bar** (~64px): page icon tile + title + subtitle (per page, listed below); right: "Client Portal" (blue tint, home icon → `/portal/appointments`), search "Search..." + "⌘K" chip, bell with red count, account pill (dark-red gradient) avatar + business name + chevron. Account menu, bell panel, ⌘K search **(not opened — design needed)**.
- Leads page top bar shows generic "Dashboard" (missing mapping bug — use "Leads").

#### C1. Overview `/dashboard` — top bar "Overview" / "Business performance at a glance"
**Filled state** (S01 §2b, S02 §2, S06 §11, S07 §2b)
- Greeting row: building tile + time-of-day greeting ("Good afternoon") / business name; pill "● {n} AGENT(S) LIVE" (or "● NO AGENTS ACTIVE"); right "⟳ Refresh".
- 5 KPI cards: Catalog Items (red, box) · Total Conversations (green, chat) · Bookings (orange, calendar) · Conversion Rate (% , red→green, trending-up; = bookings/conversations, e.g. 8/9 = 88.9%) · Avg. Call Duration (m:ss, purple, clock; 0:00 when only form bookings).
- **Conversation Trend** (2/3): "Last 14 days · calls & bookings"; line chart daily x-axis, red "Calls", orange "Bookings" (area fill); hover tooltip "Sep 26 / Calls : 0 / Bookings : 0".
- **Today's Activity** (1/3, zap icon): Today's Calls (red), This Week (purple), Callbacks Requested (orange), Active Agents (red), Available Items (red).
- **Catalog Items** (full): "{n} total · {m} active" + "→ Manage" (→ catalog); horizontal image cards with "Featured" (amber) / "Active" (red) badges, title, red price. Empty: box icon.
- **Recent Bookings**: "→ View All"; rows initials avatar, name, phone (+ " · Budget: 5000"), date-time right, status pill ("● confirmed"/"completed"/"pending").
- **AI Agents**: "{a} of {b} active" + "→ Manage"; agent tiles (bot, name, green "Live · Answering calls", ">") → `/dashboard/agents`.
- Loading: 4 skeleton KPI cards.

**Setup-required state** (new business, S05 §12a, S06 §1)
- Hero card (green→red glow): building tile; pill "● SETUP REQUIRED" (green); "Welcome to CallFlow AI"; "Your business details are missing. Start by adding your phone number, email address and address in Settings — then you're a few steps away from an AI receptionist that answers calls 24/7 and books appointments automatically."; button "→ Complete Business Details".
- "Complete these steps to go live" + "0 / 4 complete". 4 step cards (tinted icon, faded number 01–04, "STEP 0X", title, text, link):
  - 01 green building — "Complete Your Business Details" — "Your business details are missing: phone number, email address, address. Add them in Settings so the AI and your customers have the right contact information." → "Go to Settings ›"
  - 02 red cube — "Add Your Catalog Items" — "Upload your available catalog items with photos, pricing, and features. The AI uses this data to answer client enquiries accurately." → "Add Catalog Items ›"
  - 03 purple mic — "Create an AI Voice Agent" — "Choose a voice, personality, and greeting. Assign it to a specific catalog item or set it up as your general receptionist." → "Create Agent ›"
  - 04 orange `</>` — "Embed on Your Website" — "Copy one script tag and paste it on your site. Clients can call your AI instantly, 24/7." → "Get Embed Code ›"
- "WHAT YOU GET AFTER SETUP": "Live Catalog Items / AI answers questions from your real catalog"; "Auto Bookings / Clients schedule while they talk"; "Full Transcripts / Every call logged & searchable"; "Live Analytics / Tracks calls, leads & conversions".
- After saving business details the page shows the **empty-data** filled layout (all zeros, "● NO AGENTS ACTIVE", "0 total · 0 active"). Exact completion rules per step **(not shown — design needed)**.

#### C2. Analytics `/dashboard/analytics` — "Analytics" / "Performance insights & trends" (S02 §3)
- 4 KPI cards: Total Conversations (red), Appointments Booked (green), Conversion Rate (purple), Avg. Call Duration (orange).
- "30-Day Trend" (2/3): lines Conversations (red) + Appointments (purple), x labels every 5 days; tooltip "Sep 15 / Conversations : 0 / Appointments : 0".
- "Outcome Split" (1/3): donut; legend "Appointments Booked" (other slices **not shown**).
- "This Week — Daily Breakdown": grouped bars Mon–Sun, Conversations (red) + Appointments (purple).
- 4 summary tiles (thick red left edge): "TODAY" n + green "n booked"; "THIS WEEK" n + "n booked"; "THIS MONTH" n; "CALLBACK REQUESTS" n.

#### C3. Catalog list `/dashboard/catalog` — "Catalog" / "Manage your catalog items" (S02 §4)
- Stats strip: "TOTAL ITEMS" (red), "ACTIVE" (red), "INACTIVE" (orange), "STOREFRONT ENABLED" (purple) — reflect current filter.
- Card header: "Catalog" / "{n} items · {m} on storefront"; "Import Excel" (ghost, spreadsheet icon) + "+ Add Item" (→ `/dashboard/catalog/new`).
- Filters: search "Search title, category or description...", "Filter by category..." (free text, tag icon), select "All Types" (All Types, Service, Product, Listing), select "All Statuses" (options not opened; statuses active/inactive/sold/completed). Refetch on change (list briefly empty).
- Rows (no header, newest first): 64px thumbnail (placeholder grid icon if none); title + type pill ("Product" orange / "Service" red); tag icon + category; "Added Oct 5, 2026"; right: red price + status pill ("Active"); "STOREFRONT" toggle (red on / grey off; instant, updates stats); icon buttons external-link (public page), pencil (→ detail page), trash (delete; confirm **not shown**). Bug to avoid: row titles nearly invisible (dark on dark).
- **Import Excel modal** "Import Catalog from Excel": Step 1 box "Step 1 — Download the template & fill it in" / "Each row = one catalog item. Use semicolons to separate features. Not sure about the format?" + link "View example" + "⬇ Template" (downloads `catalog_import_template.xlsx`). Column reference: `title` REQ "Name of the item (required)"; `description` "Short description"; `category` "e.g. Electronics, Consulting"; `item_type` "service · product · listing"; `price` "Number, e.g. 99.99"; `price_type` "fixed · starting_at · range · call_for_price"; `features` "Semicolon-separated, e.g. Fast; Reliable"; `status` "active · inactive · sold · completed"; `storefront_enabled` "true or false"; `address / city / state / zip` "Location (optional)". Step 2 dropzone "Step 2 — Upload your filled file" / "Drag & drop or click · .xlsx, .xls, or .csv". After upload → preview: green "✓ {n} rows ready to import"; table (title, Category, Type, Price, Status, Issues ✓); "← Back" + "Import {n} Item(s)". Imported items have no photo, no type-specific details.
- **Example Excel Format modal** (light): header "Example Excel Format" / "Row 1 = column headers (bold) · Rows 2+ = your data"; table columns `title | description | category | item_type | price | price_type | address | city | state | zip | features | status | storefront_enabled`; rows: Premium Consultation | One-hour strategy session with senior expert | Consulting | service | 250 | fixed | 123 Main St | New York | NY | 10001 | Video call available; Report included | active | true — Wireless Headphones Pro | Noise-cancelling, 30hr battery life | Electronics | product | 149 | fixed | — ×4 | Bluetooth 5.0; USB-C charging; Foldable | active | true — Downtown Office Space | 1,200 sqft open-plan office, 6th floor | Commercial | listing | 3500 | starting_at | 88 Park Ave | Austin | TX | 78701 | Parking included; 24/7 access; Kitchen | active | false. Legend (required / enum / free text / optional). Allowed-values cards (item_type, price_type, status, storefront_enabled, features example "Free delivery; Gift wrap; 1-year warranty", price "99 · 149.99 · 0"). Buttons "⬇ Download Template" + "Got it — Close".

#### C4. Create item `/dashboard/catalog/new` — top bar "Item Detail"; breadcrumb "← Catalog / New Item" (S02 §4h)
- Form card "Create Catalog Item" + right sticky "Tips" card (text: "Use **Vehicle Listing** for physical properties, rooms, or units for sale or rent." / "Use **Service / Repair** for time-based or skill-based offerings billed by session or job." / "Use **Accessory / Part** for physical or digital goods sold individually." / "The **Additional Details** section auto-fills fields relevant to your industry — customize as needed." / "Toggle **Active** to control whether your AI agent mentions this item during calls.").
- Fields in order:
  1. Photos — dashed tile "⬆ Add Photo" (one file per pick; first = "Cover" badge; toast "1 photo uploaded").
  2. Item Type — industry labels (auto: Vehicle Listing (default) / Service / Repair / Accessory / Part → listing / service / product).
  3. Title * — placeholder "e.g. 2022 Honda Accord Sport — 28k Miles".
  4. Description — "Describe the vehicle or service, highlight key features and condition...".
  5. Category — input "e.g. Certified Pre-Owned, SUV" + industry quick-pick chips (fills input; selected solid red).
  6. LOCATION (listing type only): Address ("123 Main St"), City ("New York"), State ("NY"), ZIP ("10001").
  7. Price ($) ("e.g. 24990") | Price Type (Fixed Price / Price Range / Starting At / Call for Price — labels from Services modal; range min/max inputs **not shown**).
  8. Status (Active / Inactive / Sold / Completed).
  9. Features & Highlights — preset toggle chips + "Add a custom feature..." + "Add" + removable selected chips.
  10. Additional Details — key rows prefilled by item type (see §8.3), empty Value inputs, red "×" remove, "+ Add Field". Empty state: "No additional details yet" / "Click "Add Field" to add key-value pairs relevant to your business".
  11. Item-Specific AI Agent — "No dedicated agent (use default)" / agents.
  12. Toggles: Featured (off), Active (visible to AI) (on), Show on Storefront (on).
  13. Deposit Amount ($) — "e.g. 100 — leave blank to disable deposits".
  14. "Cancel" + "Create Item" → redirect to detail page, toast "Item created".

#### C5. Item Detail `/dashboard/catalog/{uuid}` — "Item Detail" / "View and manage catalog item" (S02 §4f)
- Breadcrumb "← Catalog" / title. Right: "✎ Edit" (opens modal), visibility toggle "👁 Active" ↔ "Inactive" (eye-off) — toasts "Item deactivated" / "Item activated" (this toggles AI visibility, not the status enum), "🗑 Delete" (solid red; confirm **not shown**).
- Gallery: cover (~60%) with "● Active", "★ Featured", bottom-left type pill; hover zoom icon; 2×2 thumbnails (placeholders). Strip "🖼 {n} photos · First photo is the cover" + "⬆ Add Photos" + "🔍 View All" (lightbox **not shown**).
- Main: title card (title, tag + category, price + price-type label "Fixed"); "Description"; "Features & Highlights" pills; "Details" grid (Additional Details key/value); banner "This item is active and visible to your AI agents" / "When clients call, the AI will mention this item including its price and features." (inactive variant **not shown**).
- Right: "Status" radio list Active / Inactive / Sold / Completed + toggle "Visible to AI Agent" ("AI uses this item when answering client calls"); "Item Details" (Type, Category, Price Type "Fixed Price", Storefront "Visible", Created, Item ID mono + copy); "AI Agent" card ("The dedicated AI agent that answers calls about this item" + agent tile "Live · Handling calls" + external link).
- **Edit modal** "Edit: {title}": Photos grid (Cover badge, "⬆ Add" multi-select, toast "1 photo uploaded" each), Item Type, Title *, Description, Category + chips, Price ($) | Price Type, Status, Features & Highlights, Additional Details (+ Add Field), Item-Specific AI Agent, toggles Featured / Active (visible to AI) / Show on Storefront; "Cancel" + "Save Changes" → toast "Item updated". (Deposit field present on create; in edit observed blank for imported item.)

#### C6. Storefront Management `/dashboard/storefront` — "Storefront" / "Online inquiries, bookings & orders" (S02 §4j, S03 §1)
- Header "Storefront Management" / "Catalog items, inquiries, bookings, and orders from your storefront".
- "YOUR MARKETPLACE URL" bar: `{APP_URL}/store/{slug}` + "Open" (new tab) + "Copy Link".
- Stats: TOTAL ITEMS, ACTIVE ON STOREFRONT, PENDING INQUIRIES, REVENUE ($ from orders/deposits).
- Tabs: Items · Inquiries · Bookings · Orders. Items = 4-col grid (cover, orange "Active", external-link, title, category, red price).
- Inquiries / Bookings / Orders tabs, including the **inquiry reply** UI, **(not shown in video — design needed)**. Slug format `{name}-{random4}` (e.g. `carfix-paqk`).

#### C7. Orders `/dashboard/orders` — "Orders" / "Purchase orders from customers" (S03 §2)
- Header "Orders" / "Customers who purchased your catalog items" + "Refresh".
- Stats: TOTAL ORDERS, PAID (green), PENDING (orange), REVENUE (blue).
- Status pills with counts: All · Pending · Confirmed · Completed · Cancelled.
- Order card: thumbnail, item title, pin + city/state, buyer name, red email + phone; status badge (Confirmed blue / Completed green); tiles "SALE PRICE", "PAYMENT" (Paid), "DATE", "STRIPE REF" (mono); "SHIP TO" address; "Add Fulfillment Info" (**not shown**); "Tracking Timeline" collapsible (blue, count badge) → spinner → empty "No tracking events yet. Add the first update below." + "+ Add Tracking Event"; footer "Order ID: {n}" + "Update status:" select.
- Add Tracking Event form: "ADD TRACKING EVENT"; type select (default "Shipped"; other options **not shown**), title (auto-filled from type), "Description (optional)", "Location (optional, e.g. Chicago, IL)"; "+ Add Event" (→ "Saving...") + "Cancel".
- Timeline entry: icon, title, description, pin + location, badge ("SHIPPED"), timestamp, trash (delete). Newest highlighted, older dimmed.
- Status → Completed auto-adds event "Order Delivered" / "Order status changed to Completed" / "DELIVERED" (green) and emails buyer "Order Update — Completed: {Item}".
- Empty: bag tile "No orders yet" / "When customers purchase your catalog items, their orders appear here."
- How an order is created (purchase checkout on item page for products) **(not shown in video — design needed)**; demo order existed already.

#### C8. Call Log `/dashboard/conversations` — "Call Log" / "Client call history and transcripts" (S03 §3, S07 §2c–d)
- Card "Call Log" / "{n} total calls · click any row to view transcript"; search "Search by name, phone or email..."; "All Statuses" select (options not opened).
- Table: CLIENT (name + phone; "Unknown"/"—") · STATUS ("● completed", "● active") · DURATION ("2:49" / "—") · SENTIMENT ("● positive" / "—") · BOOKING ("✓ Booked" green / "—") · STARTED (relative, "3 minutes ago") · chevron.
- Form/portal bookings create a row with no duration/sentiment/transcript. Unfinished voice sessions stay "active" ("Unknown").
- **Call Details modal**: "Call Details" / "{date time} · {caller} · {duration | Duration unknown}"; info strip CALLER · PHONE · EMAIL · SENTIMENT (strip hidden for unknown caller); "TRANSCRIPT" — "Loading transcript..." then chat (AI left: red "AI" avatar, dark-red bubble; caller right: plain text + grey "C" avatar) or "No transcript available for this call". No recording playback seen.

#### C9. Leads `/dashboard/leads` (S03 §4, S07 §2e)
- Header user-plus tile + "Leads" / "AI-captured leads from call conversations" + pill "{n} total".
- Filter pills: All · New (blue) · Contacted (orange) · Qualified (purple) · Converted (green) · Lost (red), each "(n)".
- Search "Search by name, email, phone, or interest...".
- Empty: "No leads yet" / "Leads are captured automatically when the AI collects caller info during conversations."; filtered empty "No leads match your filters" / "Try adjusting your search or filter."
- Lead row/card layout and lead detail/status change **(not shown in video — design needed)**; leads were always empty (bookings do not create leads).

#### C10. {Appointments} `/dashboard/appointments` — "Test Drives" / "Manage client bookings & schedule" (S03 §5)
- Card "{Term}" / "{n} total · updates in real time"; "+ New {Term}" (not clicked — **design needed**, likely the Agent Studio manual form).
- Search "Search by name, phone or email..." + "All Statuses".
- Table: CLIENT (name, phone · email) · BUDGET / PRE-APPROVAL (interest + "Budget: 5000") · SERVICE ("—" if none) · SCHEDULED (date / time) · PAYMENT ("Unpaid", "Paid (Cash)", "Paid") · STATUS pill · ACTIONS: red clock icon (purpose **not shown**), blue calendar-clock (reschedule), red eye (details), status select ("Confirmed ⌄"; options not opened). Completed row: only eye + "Completed".
- Inline reschedule: native `datetime-local` + purple "Save" + "×".
- **Details drawer** "{Term} Details" / "ID: {uuid8}...": pills status + payment; "CUSTOMER INFORMATION" (FULL NAME, PHONE, EMAIL, INTERESTED IN); "{TERM}" (SCHEDULED, DURATION "45 minutes"); "NOTES"; "PAYMENT MANAGEMENT" "Mark as Cash Paid" (green outline); "QUICK ACTIONS" "Mark Complete" + "Cancel".
- Mark Complete → toast "Status updated to completed" / "Email sent to {email}"; emails + notification (should refresh immediately).

#### C11. Schedule `/dashboard/appointments/schedule` — "Schedule" / "Manage your appointment calendar" (S03 §6)
- Stat cards: Today's Total, Confirmed, Pending, Unpaid Today.
- Month calendar ("October 2026", "‹ Today ›"; today red text; selected red pill; red dot = has appointments; legend "● Has appointments") + Day agenda ("Tue, Oct 6" / "1 test drive", ‹ ›; entry time red + duration, name, status, "service · phone", payment tag).
- "Upcoming · Next 30 Days" / "{n} scheduled": date block (red "OCT" + day), name, "time · service ('General' if none) · phone", payment tag + status.
- Drawer (variant of C10): header name / "9:30 AM · 45m"; pills; "CLIENT INFORMATION" (name, phone, email, budget); "SERVICE" + "Price: $49.00"; "NOTES"; "{TERM} STATUS" Mark Complete + Cancel (hidden when completed); "PAYMENT" "Mark as Cash Paid" → inline "Cash amount received" number + "Confirm Cash" + "Cancel" (saves, notification "Payment Updated"). Payment tag shows "Paid (Cash)" afterwards (refresh correctly).

#### C12. {Customers} `/dashboard/customers` — "Customers" / "Customers profiles & activity" (S01 §2c, S03 §7)
- Stats: TOTAL CLIENTS (red), PORTAL ACCOUNTS (indigo), TOTAL {TERM PLURAL} (orange), TOTAL REVENUE (red; demo excluded cash — **Variant/bug**).
- Card "Client Profiles" / "{n} unique customers · click to expand {term} history"; search "Search by name, email, phone or budget...".
- Accordion rows (unique by email): initial avatar; name + "Portal Account" (indigo/blue) + optional "{n} pending" (amber); email, phone; metrics Appointments / Completed / Paid / Last Visit; chevron.
- Expanded: tiles "INTERESTED IN" (latest) + "PORTAL SINCE" (portal users) or "BUDGET RANGE"; "APPOINTMENT HISTORY ({n})" table DATE & TIME · SERVICE · DURATION · STATUS · PAYMENT ("✓ Cash" + "$600.00" / "Unpaid") · "View" (target **not shown**).

#### C13. AI Agents `/dashboard/agents` — "AI Agents" / "Configure voice agent personalities" (S03 §8, S04 §7, S06 §4, S07 §3a)
- Plan-limit banner (amber): "🔒 Agent limit reached ({n}/{max}) on Free plan" + "Upgrade Plan" (opens Upgrade modal).
- "Active AI Agents ({n}/{max})" / "Your deployed voice agents handling client calls" + "+ New Agent" (at limit → Upgrade modal; create flow below limit **not shown — design needed**, presumably same 2-step modal empty).
- Agent row: mic tile, name, "Active" (green), "Voice: {voice} · {personality} · {interruption} interruption", tag "{n} services" (red) or "No services assigned" (amber). Actions: "▷ Test" (→ Agent Studio), active/inactive toggle icon (glyph read variously as toggle / phone-off / video), pencil (Edit modal), trash. **Variant:** S07 read the tag as "2 sessions" — use "{n} services".
- Empty: "No agents yet" / "Pick a pre-built agent below or create a custom one" + "+ New Agent" + "or choose a template ↓".
- "AI Agent Templates" / "Choose a specialist and activate in one click" + pill "{n} agents available"; filter chips "All" + one per template specialty with counts; template cards (§8.5): icon tile (template colour), tag, subtitle, specialty, capability chips "+2 more", "Best for: …", "🎙 {Voice} · {Personality}", buttons "+ Activate Agent" (template colour) / "⊙ Already Active" (disabled) + "Preview" (**not opened — design needed**). Templates shown = industry template(s) + generic Alex.
- Activate → toast '"{Agent name}" activated — assign services in Edit'.
- **Upgrade Your Plan modal** — see C19.
- **Edit Agent modal** step 1 "Step 1 of 2 — Agent Settings" (step dots): Agent Name *; Voice (Marin - Natural Female (recommended), Cedar - Natural Male (recommended), Alloy - Neutral, Ash - Clear Male, Ballad - Expressive Male, Coral - Warm Female, Echo - Male, Sage - Calm Female, Shimmer - Soft Female, Verse - Versatile Male); Personality (Professional, Friendly, Formal, Casual); Interruption Sensitivity ("Low - Let AI finish speaking", "Medium - Balanced", "High - Interrupt immediately"); Language (English first, then 60+ alphabetical: Afrikaans, Albanian, Amharic, Arabic, Armenian, Azerbaijani, Basque, Belarusian, Bengali, Bosnian, Bulgarian, Catalan, Chinese (Mandarin), Croatian, Czech, Danish, Dutch, Estonian, Finnish, French, Galician, Georgian, German, Greek, Gujarati, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Irish, Italian, Japanese, Kazakh, Korean, … rest **not captured**); Greeting Message; System Prompt ("Instructions for how the AI should behave on client calls"). Footer "Cancel" + "Next: Assign Services →".
- Step 2 "Step 2 of 2 — Assign Services": info "Which services can this agent discuss?" / "The AI will only recommend and answer questions about the services you select here. Different agents can have different service scopes."; "Filter services..." + "Clear all"; "{n} services available" + "{m} selected"; selectable rows (check-circle, name, description, duration tag, price); footer "{m} services assigned" + "← Back" + "Save Changes" → toast "Agent updated".

#### C14. Agent Studio `/dashboard/agents/{id}` — "Agent Studio" / "Configure and test live voice" (S03 §8c, S07 §3b)
- Header "← Back", bot tile, agent name, "Active", "Voice: echo · friendly". Tabs "⚙ Configure" · "▷ Test Live".
- **Configure**: card "Agent Configuration" / "Update how this agent behaves on client calls": same fields as Edit step 1 (Greeting helper "First thing the AI says when the call connects"); Language + Save below fold **(not shown)**.
- **Test Live** sub-tabs "🎙 Voice Call" · "📅 Book {Term}".
  - Voice Call: left "Live Test" / "Talk to your agent in real time" — agent chip ("echo voice · friendly", "Active"); mic orb (~110–120px, glow rings); idle "Ready to test" / "Click the mic to start a call" (+ "↻ Clear" after a call); in-call "Agent Speaking" | "Listening" / "Speak now — the agent is hearing you", timer "🕐 00:17", "End Call"; "Testing tips": "· Allow microphone access when prompted", "· Test booking a test drive end-to-end", "· Ask about services, hours, and pricing". Right "Conversation Transcript" / "Transcript appears here during the call" → "{n} messages" + "↻ Clear"; empty "No conversation yet" / "Start a call to see the transcript in real time"; AI bubbles left with meta "{Agent} · 05:42 PM", user bubbles right "You · 05:43 PM"; end bar "⊘ Call ended · {n} messages exchanged · 00:00".
  - Book {Term} (manual booking): "Book Test Drive" / "Manually create a test drive for a customer": FULL NAME *, PHONE, EMAIL * ("jane@example.com"), BUDGET RANGE ("e.g. $400k–$700k"), WHAT THEY'RE INTERESTED IN ("e.g. service name, product, or topic"), SERVICE ("— No specific service —" + "{Service} ({n} min)"), SELECT DATE * (inline calendar, past days hidden; "Selected: Tuesday, October 6"), SELECT TIME * (30-min chips; caption "Appointment at 11:00 AM on Tuesday, Oct 6"), NOTES ("Any additional notes or special requirements..."); submit "📅 Book {Term}" (disabled with "Pick a time slot" until slot). Success "{Term} Booked!" / "User One · Tue, Oct 6, 11:00 AM" + "Book Another".

#### C15. Services `/dashboard/services` — "Services" / "Your service catalog" (S04 §1, S06 §5)
- Card "Services" / "{n} services in your catalog" + "+ Custom Service". Rows: drag handle (re-orderable), clipboard tile, name, meta "{dur} min · {price}" (formats: "$20.00", "Starting at $49.00", "Call for Price", "$0.00"), 1-line description, pencil, trash (deletes immediately, toast "Service deleted").
- "Service Catalog" (collapsible) / "{n} services across {k} specialties — click to add"; "Search services..."; specialty pills "{name} · {count}" (All Specialties first); groups with "Select all"/"Deselect all"; template cards (title, 2-line description, price, duration pill; states normal / selected (red border, filled check) / added ("✓ Added to your catalog")); "Add {n} Selected" (spinner) + "Clear selection" → toast "{n} services added".
- Edit Service / Add Custom Service modal: "Service Name *", "Description" (placeholder "Brief description for the AI..."), "Duration (minutes)" (default 60), "Price Type" (Fixed Price / Price Range / Starting At / Call for Price), "Price ($)" (placeholder "120.00"), toggle "Service is active"; "Cancel" + "Save" / "Add Service" → toasts "Service updated" / (add toast **not captured**).

#### C16. Knowledge `/dashboard/faqs` — "Knowledge Base" / "Train your AI with Q&A pairs" (S04 §2, S06 §5)
- Card "Knowledge Base" / "{n} Q&A pairs training your AI" + "+ Custom FAQ". Rows: question icon, question, category pill, pencil, trash (toast "FAQ deleted"), chevron expand → answer.
- Empty: "No FAQs yet" / "Add common client questions so your AI can provide accurate information on every call".
- Edit FAQ modal: "Question *", "Answer *", "Category (optional)"; "Cancel" + "Save" → "FAQ updated". Custom FAQ modal **(not opened — assume same, title "Add Custom FAQ")**.
- "FAQ Templates" (collapsible) / "{n} pre-written Q&As across {k} topics — add in one click"; "Search questions..."; topic pills; grouped rows (select circle, question, "✓ In your knowledge base" if added, "Preview" (**not opened**), "+ Add" → toast "FAQ added"); "Select all" → "+ Add {n} Selected" + "Clear selection".

#### C17. Widget `/dashboard/widget` — "Widget" / "Embed the AI on your website" (S04 §3)
- "Embedded Widgets" / "Deploy your AI voice widget on any website" + "+ New Widget". Item: colour dot, name ("{Agent} Widget"), "Active"; meta "{position} · 🎙 {agent} · {n} interactions · {m} impressions"; eye (Preview), pencil, trash.
- Code tabs "<script>" · "React / JSX" · "Full HTML" + "Copy":
  - script: `<!-- CallFlow AI Voice Widget -->` `<script src="{APP_URL}/api/widget-script" data-business-id="{uuid}" data-position="bottom-right" data-color="#991b1b" data-agent-id="{uuid}"></script>`
  - React: component `CallFlowWidget` that appends the same script in `useEffect` and on cleanup removes it and deletes `window.CallFlow` and `window.__callFlowLoaded`.
  - Full HTML: minimal HTML5 page with the script tag before `</body>`.
- Widget Preview modal: mock page "Your website here" + floating button at position; name, "{position} · {hex}", italic greeting.
- Edit / Create Widget modal: "Live Preview" box ("Updates as you change colour and position"); "Widget Name *" (default "Main Widget"); "AI Agent" ("Default (first active agent)" + agents); "Position" ("Bottom Right"; other options **not shown**); "Primary Color" (swatch + hex + 8 presets: dark red, purple, blue, teal, green, amber, pink, navy, grey); "Greeting Message" (placeholder "Hi! How can I help you today?"); "Widget Theme" "☾ Dark" / "☀ Light"; toggle "Widget is active"; "Cancel" + "Save Changes" / "Create Widget" → toast "Widget updated".
- "Widget Templates" / "One click to create a pre-configured widget for each of your AI agents" + "{n} agent available": one card per agent (agent, voice · personality, mini mock, "● {colour name} · Bottom-right · {n} services", GREETING, chips "● Active agent", "{x} interruption", button "✓ Widget already created" / "Create Widget"). **Variant/bug:** label "Teal" with a red dot.

#### C18. Website Builder `/dashboard/website` — "Website Builder" / "Build your business website" (S01 §2a, S04 §4, S06 §6, S07 §2a)
- Toolbar: globe tile + "Website Builder" + status — unpaid "🔒 Design free · upgrade to publish"; live "● Live at /sites/{slug}". Buttons: "👁 Preview"/"✎ Edit" toggle (preview hides left panel), "💾 Save" ("Saved!" briefly), unpaid "👁 Publish" (opens payment modal) / live "⊘ Unpublish" + "↗ View Live" (new tab).
- Left panel — DESIGN: TEMPLATE cards Clarity / Pulse / Serenity (thumbnail + descriptor; selected red border); PRIMARY COLOR (default "#991b1b"), SECONDARY COLOR ("#dc2626"); FONT ("Inter (Sans)"; other options **not shown**); SITE URL "/sites/" + slug (auto from business name, e.g. "health-care"; "✓ Available" green, unique); AI AGENT ("No agent" + agents).
- CONTENT accordions:
  1. Branding — "LOGO · 1:1 recommended" upload ("Click or drag to upload" / "PNG, JPG, WebP · max 5 MB"; "Uploading..."; replace ⟳ / remove ×); "SITE TITLE" ("Your Business Name"); "SITE DESCRIPTION" ("A short tagline shown in search engines and browser tabs.").
  2. Hero Section — HEADLINE (default "Expert Service, Exceptional Results"); SUBHEADLINE (default "We help clients get the best experience with expert guidance and personalized service from our dedicated team — available 24/7 via AI."); "HERO IMAGE · 4:3 recommended"; CTA PRIMARY ("Book an Appointment"), CTA SECONDARY ("Call Now"); YEARS EXP. ("10"), CLIENTS SERVED ("2500"), SATISFACTION % ("98").
  3. About Section — MISSION (default "We believe every client deserves personalized, expert service. Our team combines years of expertise with modern…"), STORY (OPTIONAL), "ABOUT PHOTO · 4:3 recommended", TRUST BADGES (ONE PER LINE) (default "Licensed Professionals / Accepting New Clients / Virtual Consultations Available / Free Initial Assessment").
  4. Services — repeatable "Service n" (trash): ICON (emoji), NAME, DESCRIPTION, DURATION, PRICE. Defaults: Initial Consultation (📋, 60 min, Free, "A comprehensive consultation to understand your needs, goals, and timeline before we get started."), Core Service (90 min, From $150, "Our primary offering — delivered with precision, care, and attention to detail to meet your specific requirements."), Premium Package ("Complete end-to-end service with priority scheduling, detailed reporting, and dedicated support."). Add link label **not shown**.
  5. Team Members — "Member n": NAME, ROLE / TITLE, BIO, "PHOTO · 1:1 recommended". Defaults: Sarah Johnson — Managing Director; Michael Chen — Senior Specialist; Emily Rodriguez — Client Success Lead (bios per S04 §4b).
  6. Testimonials — "Review n": CLIENT NAME, QUOTE, CLIENT TYPE, RATING (5 gold stars). Defaults: Sarah M. / New Client; James T. / Returning Client; Linda K. / Long-term Client (quotes per S04 §4b). "+ Add Testimonial".
  7. Partners & Lenders — text list (trash each): Core Services, Premium Packages, Consultations, Follow-up Care, Group Bookings, Corporate Plans; "+ Add …" (label partly hidden).
  8. FAQ — "Qn": QUESTION, ANSWER. Defaults: "How do I book an appointment?", "Do you offer same-day appointments?", "What areas do you serve?", "Do you offer virtual consultations?". "+ Add FAQ".
  9. Contact Info — PHONE ("(555) 123-4567"), EMAIL ("hello@yourbusiness.com"), ADDRESS ("123 Business Avenue, Suite 100, Your City, ST 12345"), HOURS ("Mon–Fri 9am–6pm · Sat 10am–4pm"), GOOGLE MAPS ("e.g. 22.5452, 88.3217 or paste any Google…") + tip "Tip: paste GPS coordinates for the most accurate pin location".
  10. Footer — fields **(not expanded — design needed)**; preview shows tagline "Your trusted partner for exceptional service.".
- Right: live preview "Preview · {Template} template" (independent scroll).
- **Website Builder payment modal** (Publish while unpaid): header "Website Builder" / "Monthly subscription · Secure card payment"; "Preparing secure checkout..."; "🛡 Payments secured by Stripe · SSL encrypted"; summary "Monthly Subscription" "$29.00"; checklist "3 professional website templates", "Full content & brand editor", "AI voice widget embedded", "Published at your custom URL", "Renew anytime — cancel anytime"; BILLING DETAILS (name, address line 1, city, postal code, country); Stripe card element; "💳 Pay $29.00". Success → modal closes, site live (no toast captured). Paid to platform Stripe.

#### C19. Plan & Billing `/dashboard/subscription` — "Plan & Billing" / "Manage your subscription" (S04 §6)
- Header "Subscription & Plans" / "Manage your plan and usage" + "⟳ Refresh".
- Current plan card: icon + "{Plan} Plan" + "Active" / "Free forever" or "$49/month · Renews 11/4/2026"; "✦ Upgrade". Usage: "🤖 AI Agents {n} / {max}" (bar; at limit "Agent limit reached · Upgrade"), "📅 Bookings {n} / {max}".
- "ALL PLANS": Free / Pro / Business cards (§9); current = outlined + "Current" badge, no button; others "Upgrade" (Pro red, Business purple).
- Warning banner (≈80%+ usage): "ⓘ Approaching limits" / "You're using most of your Free plan allowance. Upgrade to avoid interruptions." / "💳 View upgrade options".
- **Upgrade Your Plan modal** (also from AI Agents): "Upgrade Your Plan" / "Unlock more agents and bookings"; optional amber alert "You've reached the Free plan limit of 1 agent. Upgrade to create more."; step 1 plan rows (Free "Current", Pro selected, Business) + CTA "💳 Upgrade to {Plan} — ${price}/mo"; step 2 "Payments secured by Stripe · SSL encrypted", BILLING DETAILS ("Full name *", "Address line 1 *", "City *", "Postal code", country), Stripe card element, "💳 Pay $49/mo" → "⟳ Processing..."; "← Back to plans". Success → plan pill FREE→PRO, usage limits update, banner disappears. Cancel/downgrade UI **(not shown — design needed)**.

#### C20. Notifications `/dashboard/notifications` — "Notifications" / "Alerts, calls, and system updates" (S04 §8, S07 §2f)
- Header bell + "Notifications" + "{n} new" / "{t} total · {u} unread"; "⟳ Refresh", "✓✓ Mark all read" (toast "All notifications marked as read"), "🗑 Clear read".
- Tabs: All {n} · Unread {n} · Appointments {n}.
- Grouped by day ("TODAY" + count). Row: type-coloured icon tile, bold title + type badge, description, relative time, red unread dot; trash on hover; unread = red-tinted border. Types §6.
- Bell/sidebar badge = unread count.

#### C21. Support `/dashboard/support` — "Support" / "Help & contact options" (S04 §9, S06 §9)
- Card "Support Tickets" / "Client support requests — reply to help them". Left list: subject, sender ("Client" or the requester name), status pill (Open red / In Progress amber / Closed grey), date. Empty "No support tickets yet"; right empty "Select a ticket" / "Choose a client request from the left".
- Thread: header subject + "{Business} · Opened 10/5/2026"; segmented status **Open · In Progress · Resolved · Closed**; client messages left "Client · 4:47 PM" (dark bubble; attachments as file chip); staff right "You (Staff) · 5:09 PM" (red bubble); composer "Type your reply... (Enter to send)" + send. Closed → "This ticket is closed. Change status to reply." Reply emails client "Re: {subject} — {Business}".
- "Tickets with admin" (CS §8.3) **(not shown in video — design needed)**.

#### C22. Settings `/dashboard/settings` — "Settings" / "Business profile & configuration" (S04 §10, S06 §2)
- Header "Business Settings" / "Manage your business profile and operating hours".
- Client Portal banner (when same email has client account): "Client Portal Active" / "You have both Agent and Client accounts on this email." + "↗ Open Portal" (→ `/portal/appointments`).
- Tabs "🏢 Business Profile" · "🕒 Business Hours" · "💳 Stripe Payments".
- **Business Profile**: "Business Identity" — Business Name * (new: prefilled user name), Phone Number ("(555) 000-0000"), Email Address ("info@yourbusiness.com"), Website ("https://yourbusiness.com"), Industry (emoji select, 12 options §8.1; default "🏢 Other Business"). "Business Location" / "Physical address shown to clients" — Street Address ("123 Realty Street, Suite 100"), City ("Austin"), State ("TX"), ZIP Code ("78701"). "Regional Settings" / "Timezone and currency used for bookings, availability, prices and payments" — Timezone (e.g. "Asia/Calcutta", browser-detected default), Currency ("USD — US Dollar"). "✓ Save Changes" + note "Last saved automatically on profile load" → toast "Business profile saved"; industry change relabels the app instantly.
- **Business Hours**: summary "Open 7 days a week" + day chips "S M T W T F S"; "Weekly Schedule" / "Toggle each day and set open/close times": per day chip, name, toggle, open time → close time (native time field), computed "9h". Defaults Sun 08:00 AM–05:00 PM, Mon–Fri 09:00 AM–06:00 PM, Sat 10:00 AM–04:00 PM. "✓ Save Hours" + "Changes apply to the AI agent's scheduling responses" → toast "Business hours saved".
- **Stripe Payments**: "Appointment Payment (Your Stripe Account)" / "Clients pay booking fees directly into your Stripe account. These are different from the SaaS subscription keys."; status box not connected (amber) "Not connected — clients can only pay cash" / "Enter your Stripe API keys to enable online appointment payments." | connected "Stripe connected — clients can pay online" / "Your Stripe publishable key is saved. Update by entering new keys below."; "Publishable Key (starts with pk_)" ("Safe to store — this key is public-facing"); "Secret Key (starts with sk_)" masked + "Show" ("Stored encrypted. Never shared with clients. Used server-side only to create payment intents."; saved placeholder "•••• (enter new key to update)"); button "Connect Stripe" / "✓ Update Stripe Keys" + "Get your keys at dashboard.stripe.com → Developers → API Keys" → toast "Stripe payment keys saved" / "Clients can now pay online via your Stripe account". Info "Two Stripe accounts — how it works": "Plan subscriptions (Free → Pro → Business)" / "Charged to SaaS creator's Stripe account (set in server env vars)"; "Service payments from clients" / "Charged to your Stripe account — money goes directly to you".

### 3.D Agent Studio / test — see C14.

### 3.E Voice widget

#### E1. Website / embed widget — dark variant (S01 §1a–1d, S04 §5, S07 §1)
- Launcher: bottom-right round dark-red button, white phone icon, pulse halo; tooltip "Talk to AI".
- Panel (~340×450, `#111216`, radius 16px): header mic tile + business name + red dot + status (idle = agent name; during call **stuck at "Connecting..."** — bug in original; build it to show live status) + animated equalizer when audio active + "×". Tabs "📞 Call AI" · "📅 Book" (active red underline). Footer "☆ Powered by CallFlow AI".
- Call AI idle: "Conversation will appear here" empty state; greeting text (widget setting, e.g. "Hi there! 👋 Great to hear from you! What can I help you with?"); red mic (~56px) "Tap to start" → browser mic permission → session.
- In call: transcript bubbles (AI left, dark-red tint `#2a1416`, bot avatar; caller right `#26272b`, user avatar; STT may split utterances; empty STT → "(no speech detected)"; processing "..."); bottom mic + status "● AI Speaking" / "● Listening..." + "End".
- When AI has name/date/time/phone/email it **auto-switches to Book tab** step 4 prefilled (call still live); AI says "Please go ahead and confirm it on your screen".
- Book tab wizard (4 step dots): 1 "Select a Service" (cards name + "{dur} min · {price}"; only services assigned to the bound agent) → Next; 2 "Pick a Date" (month calendar; past and closed days disabled); 3 "Pick a Time" + date ("Loading slots..." → 3-col 30-min slots; Next disabled until chosen); 4 "Your Details" — chips service + "Wed, Oct 7 · 12:30 PM – 1:30 PM (60 mins)"; FULL NAME *, EMAIL * ("jane@example.com"), PHONE ("(555) 000-0000"), BUDGET RANGE ("e.g. $200–$500 (optional)"), NOTES ("Any additional information..."); "Back" + "Book {Term}" → "Booking...". Success: red check, "{Term} Booked!", "Your test drive is scheduled for", slot, "Check your email for confirmation details.".
- **Variant:** booking by voice in the dark widget uses this form; in S01 §4b (item page) the AI booked directly without a form — the later S07 recording shows a confirm form. Use the confirm-form behaviour.

#### E2. Item-scoped widget — light variant (S01 §4, S05 §8d, S07 §4b–c)
- White card; header pink mic tile + business name + red dot + "AI Receptionist" (idle) / "Listening..." / "Speaking..."; grey equalizer dots; "×". **No tabs.**
- Idle greeting "Hi! I'm the AI agent for {Item}. Ask me anything — pricing, availability, or to schedule an appointment."; mic + "Tap to start"; footer "✧ Powered by CallFlow AI". AI bubbles pale pink `#fdf0f0` dark-red text; caller bubbles light pink/grey; status row "● AI Speaking"/"● Listening..." + "End" (pink outline). Item context injected (AI describes the current item).
- **"Confirm Your Details"** form replaces content: header "Confirm Your Details" / "Please verify before we book your test drive" + ×; pink pill "📅 Mon, Oct 12, 11:00 AM"; 👤 FULL NAME, 📞 PHONE NUMBER, ✉ EMAIL ADDRESS (AI-normalized), 🛡 WHAT ARE YOU INTERESTED IN? (OPTIONAL) (prefilled item), # BUDGET RANGE (OPTIONAL) ('e.g. $500–$1000, or "Flexible"'); "⊙ Confirm {Term}" → "◌ Confirming...". Success "{Term} Confirmed!" / "A confirmation email has been sent to your inbox." then back to transcript with AI confirmation.

#### E3. Comparison (S07 §4d)
| | Website widget | Agent Studio test | Item widget |
|---|---|---|---|
| Theme | dark (setting, independent of site) | dashboard dark | light |
| Header status | agent name → (bug) "Connecting..." | under orb: Ready to test / Listening / Agent Speaking | "AI Receptionist" → Listening... / Speaking... |
| Tabs | Call AI / Book | Configure / Test Live; Voice Call / Book {Term} | none |
| Idle greeting | widget greeting | none | item-specific |
| Booking UI | auto-switch to Book step 4 | separate manual form | "Confirm Your Details" |
| Success | "{Term} Booked!" + slot | "{Term} Booked!" + Book Another | "{Term} Confirmed!" |
| Transcript meta | none | speaker + time, count, call-ended bar | none |

Spoken greeting = agent's Greeting Message in all variants (not item-specific).

#### E4. AI behaviour (S01 §1b, §4b, S07 §1d, §4b, CS §7)
- Tools: business hours, services, catalog lookup (items, prices, warranty/details, features, categories), availability (free 30-min slots), create appointment (customer_name, customer_phone, customer_email, service, date/time, notes, budget), trigger confirm form.
- Answers only about assigned services/catalog; asks name → date/time → phone → email; normalizes phone digits and email.
- Ending without booking → lead (CS §7; never demonstrated). Call record: transcript, duration, sentiment (positive seen), outcome, "Booked".

### 3.F Client portal

#### F0. Shell (S05 §1, S07 §4a)
- Sidebar (~270px): red tile + "My Account" / "CallFlow AI"; user card (initial avatar, email/name truncated, "Client Account", person icon); "MY ACCOUNT" items (icon tile + title + subtitle; active red tint + left bar + ">"): My Purchases "Items you have purchased"; My Appointments "Scheduled appointments"; My Bookings "Deposit bookings"; My Inquiries "Questions & agent replies"; Support "Get help from the business"; Browse Catalog "Browse the catalog" (S07: "Shop services & …") → `/catalog` (leaves portal).
- Bottom: "Agent Dashboard" / "Switch to your business dashboard" (only if email owns a business; rendered after profile fetch) → `/dashboard`; "Sign Out" / "End your session" → `/`.
- Main: page title + subtitle (client email or description); "⟳ Refresh". Loading = title + centered spinner.

#### F1. My Purchases `/portal/purchases` (S05 §3)
- Title "My Purchases" / "Items you have purchased"; Refresh + bag icon button.
- Card: thumbnail, title, category chip, status pill ("◎ Completed"); boxes "PURCHASE PRICE", "PAYMENT" ("Payment Received"), "DATE"; "Order Timeline" collapsible (count) → events (icon, title, note, location, badge SHIPPED/DELIVERED, timestamp); footer business name, phone, email, "Ref: {stripe ref}", "↗ View Item".
- Empty: "No purchases found" / "Items you purchase will appear here." + "Browse Catalog".

#### F2. My Appointments `/portal/appointments` (S05 §2, §11)
- Title "My Appointments" / client email; Refresh.
- Activation banner (client without business): "Want to manage your business?" / "Activate your free Agent Dashboard — manage catalog, AI receptionist & client bookings." + "→ Activate Now" (→ "Setting up…" → `/dashboard`).
- Sections "UPCOMING · n" (red) and "HISTORY · n". Card: date tile (red upcoming, green completed, amber pending), pills (Confirmed red / Pending amber / Completed green / Cancelled; payment "✓ Paid (Cash)" / "✓ Paid"), title (service name or "General Appointment"), time + full date; chevron → "APPOINTMENT DETAILS" (phone, email, "Interest: …", notes). Upcoming actions "💳 Pay Now" (hidden once paid), "📅 Reschedule" (indigo), "⊗ Cancel". Shows appointments across all businesses for that email.
- **Pay for Appointment modal**: "Pay for Appointment" / service; "AMOUNT DUE" "$120.00" + "Full payment required"; "How would you like to pay?" — "Pay Online" ($, "Pay securely with card via Stripe") / "Pay in Person (Cash)" ("I will pay cash when I visit"). Cash → "Cash Payment Noted!" / "Please bring cash to your appointment. {Business} has been notified." + "Done" → "✓ Paid (Cash)". Online → "🛡 Payments secured by Stripe · SSL encrypted · Goes directly to {Business}", billing details + Stripe element, "💳 Pay $20.00 Online" → "Processing…" → "✓ Paid" (success screen **not captured**). Online requires tenant Stripe keys.
- **Reschedule** inline (indigo): "📅 Choose a new date & time", "DATE", "AVAILABLE SLOTS" ("Loading slots…", 4-col 30-min), "📅 Confirm Reschedule" + "Discard", note "Status resets to Pending — the business will re-approve your new time." → "Rescheduling…" → Pending. How the business re-approves: via status select in C10 (**not shown**).
- **Cancel** inline: "⚠ Cancel this appointment?" / "This cannot be undone. You'll receive a confirmation email." + "⊗ Yes, Cancel" (→ "Cancelling…") + "Keep It" → moves to History "⊗ Cancelled".

#### F3. My Bookings `/portal/bookings` (S05 §4)
- Title "My Bookings" / email; "⌂ Browse Catalog". "ACTIVE · n". Card: thumbnail, status "◎ Confirmed", item title, pin + location, category chip; "PRICE" (demo shows item price, not deposit — **Variant/bug**; show deposit paid) + "BUSINESS"; "↗ View Item". Booking status lifecycle beyond Confirmed **(not shown)**.

#### F4. My Inquiries `/portal/inquiries` (S05 §5)
- Title "My Inquiries" / "Questions you sent to businesses — and their replies". Expandable card: thumbnail, title, location, price, status ("◎ Replied"; unreplied label **not shown**), "Sent {date}"; "YOUR MESSAGE" box; "REPLY FROM {BUSINESS}" + date + red-tinted reply; "Contact {Business} directly: {phone} {email}"; "↗ View item".

#### F5. Support `/portal/support` (S05 §6, §11e)
- Title "Support" / "Get help from the business". Left "My Tickets" + "+ New" → inline "New Support Request" input "Describe your issue briefly" + "Create" ("Creating…") + "Cancel". Ticket row: subject, status ("open"), date. Right: "<" + subject + "Opened {date}"; empty "No messages yet. Send your first message below."; composer paperclip (file picker; attachment strip filename + size + ×), "Type your message... (Enter to send)", red send. Own messages right red gradient with time; attachments as file chip. Empty states "No tickets yet" / "Select a ticket" / "or create a new support request".
- Which business a ticket goes to when the client has several **(not shown — design needed)**.

### 3.G Admin panel

#### G0. Shell (S01 §0, S06 §10a)
- Separate dark layout (greyer sidebar, no red gradient). Header shield tile "Admin Panel" / "PLATFORM CONTROL"; "NAVIGATION": Dashboard, Users, Businesses, Subscriptions, Payments, AI Agents, Calls, Appointments, Catalog, Analytics, Appeals, System; "↪ Sign Out". Top bar "• Platform Admin" + avatar "TH" + admin email.
- Page header: icon tile + title + red count pill + subtitle. Tables: uppercase grey headers. Loading skeletons ("Loading..." label on dashboard).

#### G1. Dashboard — "Platform Overview" / "Real-time stats across all businesses"
- "Last updated: 5:09:38 PM" (auto-refresh) + "⟳ Refresh". 6 stat cards (coloured top border, icon, "↗ Live" chip): Total Users; Total Businesses; Est. Monthly Revenue ("From active paid plans"); Active Subscriptions; Calls Today ("Conversations started today"); Appointments Today ("Bookings created today").
- "Recent Businesses" / "Latest 5 signups" (initials, name, "email · City, State", date); "Recent Subscriptions" / "Latest 5 plan activations" (S01 read "Latest 5 paid activations") (name, plan badge, "Active · date", amount "Free"/"$49/mo").

#### G2. Users `/admin/users`
- "Users" ({n}) / "All registered accounts"; "Search by email..."; pills All · Active · Suspended · Agents · Clients (counts).
- Columns EMAIL · JOINED · LAST SIGN IN · ROLE ("AGENT"/client) · BUSINESS · STATUS · ACTIONS ("↗ View").
- Detail `/admin/users/{id}`: "← Back", email, UUID, plan badge; stats TOTAL CALLS, AVG DURATION ("0m 0s"), APPTS BOOKED, REVENUE, POSITIVE CALLS ("—"/"0%"); "Account" (Email, Verified, Joined, Last Sign In, Status); "Business" (Name, Email, Phone, Location, Active); "Account Suspension": "⚠ Suspend Account" → inline "Suspend Account" — "This will immediately ban the user, disable their business, AI agents, catalog items, and embedded widgets. They will be redirected to the suspended page."; "INTERNAL REASON (ADMIN ONLY) *" ("Why is this account being suspended? (only admins see this)"); "MESSAGE SHOWN TO USER *" ("This message will be shown to the user on the blocked page and in their email..."); checkbox "Send suspension email to user" (default on); "Confirm Suspension"; toggle back "⚠ Cancel". "Recent Calls (n)" (STATUS, DURATION, SENTIMENT, APPT?, DATE; empty "No call logs"); "Recent Appointments (n)" (CUSTOMER, SCHEDULED, STATUS, AMOUNT; empty "No appointments").
- Post-suspension UI (status Suspended, unsuspend button) **(not shown — design needed)**.

#### G3. Businesses `/admin/businesses`
- "Businesses" / "All registered businesses"; "Search by name or email..."; columns NAME · EMAIL / PHONE · CITY / STATE · PLAN · STATUS ("✓ Active") · CREATED · ACTIONS.
- Detail: name + "/{slug}", badges plan + status; "Business Info" (Email, Phone, Location, Website, Timezone, Created) + "Deactivate Business" (result **not shown**); "Subscription" (Plan, Status, Period Start, Period End); "AI Agents (n)" ("{voice} · {lang}"); "Recent Calls (n)" (CALLER, STATUS, DURATION, APPT, DATE).

#### G4. Subscriptions `/admin/subscriptions`
- "Plan overview across all businesses"; stats Active Subscriptions, Total MRR, Free Tier Users; tabs All · Active · Canceled · Free; columns BUSINESS · EMAIL · PLAN · STATUS · PERIOD ("Oct 5, 2026 → Nov 4, 2026" / "→ —") · MRR · CREATED. Website-builder subscriptions not listed (where admin sees them **not shown**).

#### G5. Payments `/admin/payments` — **(not shown in video — design needed)**.

#### G6. AI Agents `/admin/agents`
- "Manage all AI voice agents across businesses"; stats Total Agents, Active; table AGENT NAME (initials) · BUSINESS · VOICE (mono pill) · LANGUAGE ("en") · STATUS · MAX DURATION ("600s") · CREATED. Row actions none seen.

#### G7. Calls `/admin/calls` — "Call Logs" / "All conversations across the platform"
- Stats Total Calls, Today's Calls, Avg Duration, Appointments Booked; tabs All · Completed · In Progress · Failed; table CALLER · BUSINESS · AGENT · DURATION · STATUS · SENTIMENT · APPT BOOKED · CREATED.

#### G8. Appointments `/admin/appointments`
- "All scheduled appointments across the platform"; stats Total Appointments, Today, Upcoming, Revenue Collected; tabs All · Upcoming · Completed · Canceled; table CUSTOMER · EMAIL · BUSINESS · SCHEDULED AT · STATUS · PAYMENT (Unpaid/Cash/Paid) · AMOUNT PAID · CREATED.

#### G9. Catalog `/admin/catalog`
- "All catalog items across the platform"; stats Total Items, Active, Featured, Marketplace Enabled; "Search by title or city..."; table TITLE · BUSINESS · CITY / STATE · PRICE · TYPE · STATUS · FEATURED (star) · MARKETPLACE ("Yes") · CREATED.

#### G10. Analytics `/admin/analytics`
- "Platform-wide trends and insights": "New Signups" / "Last 30 days" (red bars, "↗ Total n businesses"); "Call Volume" / "Last 30 days" (blue, "↗ Total n calls"); "Plan Distribution" / "Subscriptions by plan tier" (horizontal bars); "Top 5 Businesses" / "By appointment count"; "Call Sentiment" / "Overall breakdown across all conversations" (Positive / Neutral / Negative tiles).

#### G11. Appeals `/admin/appeals`
- "Account suspension appeal inbox"; "Search by email..."; pills Pending (default) · All · Approved · Denied · Info Requested; empty "No pending appeals — inbox clear.". Appeal row/detail and approve/deny/request-info actions **(not shown — design needed)**.

#### G12. System `/admin/system` — "System Settings" / "Runtime environment, services, and admin configuration"
- "Environment Info": Node.js Version (pill), Environment Mode ("DEVELOPMENT").
- "Services Status": Stripe Payments (`STRIPE_SECRET_KEY`), Supabase Database (`NEXT_PUBLIC_SUPABASE_URL`), Admin Auth (`ADMIN_EMAILS`) — each "✓ Configured".
- "Admin Email Management": "To add or remove admins, update the `ADMIN_EMAILS` variable in your `.env.local` file (comma-separated)." + list (shield + email + "SUPER ADMIN").
- "Actions" card — content cut off **(design needed)**. No plan editor seen (CS §8.7 "plans, general config" narrated only).

#### G13. Suspended page `/blocked` — **(not shown in video — design needed)**: show admin's "message shown to user" + appeal form with document upload (CS §8.7).

---

## 4. Flows

Notation: → screen/action; **W** data written; **E** emails; **N** notification; **Then** where it appears.

1. **Voice booking on website widget** (S01 §1, S07 §1–2)
   1. `/sites/{slug}` → launcher → "Tap to start" → mic permission → realtime session with the site's agent (W: conversation status active).
   2. AI lists catalog/services, collects name, date/time (availability tool), phone, email.
   3. Widget auto-switches to Book step 4 prefilled → user edits budget/notes → "Book {Term}".
   4. W: appointment (status confirmed, payment unpaid, budget, notes, service, duration), customer by email, conversation completed with duration + sentiment + booked flag + transcript.
   5. E: customer "{Term} Confirmed — {Business}"; owner "New {Term} — {Name} on {Date}". N: "New {Term} Booked".
   6. Then: Overview KPIs, Call Log (+ Call Details transcript), {Appointments}, Schedule, Customers, Notifications, client portal (if/when registered).
2. **Form booking (widget Book tab)** (S04 §5, S05 §10): service → date → time → details → "Book {Term}". W: appointment + Call Log row without transcript ("✓ Booked"). E/N same as Flow 1. Customer matched by email.
3. **Booking without account → portal account** (S05 §10–11): Flow 2 with a new email → confirmation email has "View in Client Portal →" (`/portal`) → `/portal/login?redirect=%2Fportal` → "Create a client account" → `/portal/register` → "Check your email" → Supabase "Confirm your email address" → link → `/portal/appointments` (sign in) → all past bookings with that email listed; business Customers shows "Portal Account" and PORTAL ACCOUNTS +1.
4. **Item-page voice booking** (S07 §4): `/catalog/{id}` → light widget → AI knows item → collects details → "Confirm Your Details" → "Confirm {Term}" → appointment (interest = item) + emails + notification.
5. **Catalog deposit payment** (S05 §8a): item page → "Book & Pay Deposit · $X" → details → "Continue to Payment" (PaymentIntent on tenant Stripe) → billing + card → "Pay Deposit" → "Booking Confirmed!" + Ref pi_…. W: item booking (status confirmed, deposit, PI id). E: client "Booking Deposit Confirmed — {Item}" ("Item Booked!…"); owner "New Booking Deposit — {Name} reserved {Item}". N: "New Booking Deposit Received" ("{Name} paid a $X deposit for {Item}"). Then: portal My Bookings, Storefront Bookings tab / Revenue, admin Appointments revenue (S06 counts $20 deposit).
6. **Schedule from item page** (S05 §8b): "Schedule" → date → slot → notes → "Confirm Appointment" → "Appointment Scheduled!". W: appointment "General Appointment", interest = item. E: owner "New {Term} — {Name} on {Date}", client "{Term} Confirmed — {Business}". Then: Recent Bookings, Schedule ("General"), portal My Appointments; slot removed for others.
7. **Product purchase → order tracking** (S03 §2, S05 §3): purchase checkout itself **(not shown — design needed)**. W: order (paid, Stripe ref, ship-to). N: "New Order Received" ("{Name} purchased {Item} for $X"). Business Orders → "+ Add Tracking Event" (W: tracking event) → "Update status" Completed (W: status + auto event "Order Delivered"). E: buyer "Order Update — Completed: {Item}". Then: portal My Purchases timeline; Storefront Revenue.
8. **Inquiry → reply** (S05 §8c, §5): item page "Ask a Question" → "Inquiry Sent!". W: catalog inquiry (pending). N: "New Catalog Inquiry" ('{Name} asked about "{Item}"'). Storefront PENDING INQUIRIES +1. Business reply UI **(not shown)** → inquiry "Replied" → portal My Inquiries "REPLY FROM {BUSINESS}". Inquiry emails (CS `inquiryNotification.ts`) **not seen**.
9. **Client → business activation** (S05 §12, S06 §1–2): portal banner "Activate Now" → "Setting up…" → W: business (name = client full name, industry Other Business, plan Free, slug from name) → `/dashboard` setup-required Overview → Settings save (name, phone, email, website, industry, address, timezone) → hours → Stripe keys. Portal then shows "Agent Dashboard" switch.
10. **Reschedule (client)** (S05 §11b): portal card "Reschedule" → date → slot → "Confirm Reschedule". W: scheduled_at, status pending. E: client "{Term} Rescheduled — {Business}"; owner "[CallFlow AI] {Term} Rescheduled — {Name}". N: "{Term} Rescheduled" ("{Name} rescheduled from X to Y").
11. **Cancel (client)** (S05 §11c): "Cancel" → "Yes, Cancel". W: status cancelled. E: owner "[Cancellation] {Name} cancelled their {term} — {Ddd, Mon D, h:mm A}"; client "{Term} Cancelled — {Business}". N: "{Term} Cancelled by Customer".
12. **Pay appointment (client)** (S05 §11a): "Pay Now" → cash → W: payment_method cash (pending) → N: "Cash Payment Selected" ("{Name} will pay $X in cash…"); or online (tenant Stripe) → W: paid + amount → N: "Payment Received" ("{Name} paid $X online…"). Emails **not seen**.
13. **Business completes / cash-marks** (S03 §5–6): drawer "Mark Complete" → W: completed → toast "Status updated to completed / Email sent to {email}" → E: client "{Term} Completed — {Business}" ("Thank you for meeting with us!"), "[CallFlow AI] {Term} completed — {Business}" → N: "{Term} Completed". "Mark as Cash Paid" → amount → "Confirm Cash" → W: payment cash + amount → N: "Payment Updated" ("Payment status changed to cash — $600.00 received") → Customers history "✓ Cash $600.00"; admin revenue.
14. **Support ticket** (S05 §6, S06 §9): portal "+ New" → subject → "Create" (W: ticket open) → message + attachment (W: messages, file) → business Support list → staff reply (W: message) → E: client "Re: {subject} — {Business}" → status In Progress / Resolved / Closed (closed blocks replies).
15. **Industry switch** (S04 §10a): Settings › Industry → Save → sidebar/page labels, Customers wording, Service/FAQ/agent templates switch instantly; switching back reverts. Existing data unchanged.
16. **Plan upgrade** (S04 §6): Plan or AI Agents limit → Upgrade modal → pick Pro → billing + card (platform Stripe) → "Pay $49/mo". W: subscription (pro, active, period start/end +30 days). Then: sidebar pill PRO, limits 10/99, banner gone, admin Subscriptions/MRR. Emails **not seen**.
17. **Agent activation & service scoping** (S04 §7, S06 §4–5): template "+ Activate Agent" (blocked at limit → Upgrade modal) → W: agent from template → toast → Edit → Assign Services → W: agent_services. Website "AI AGENT" select → widget on `/sites/{slug}` uses that agent and its services in Book step 1.
18. **Website subscription & publish** (S06 §6, S04 §4): design (free) → "Save" → "Publish" → $29 payment modal (platform Stripe) → W: website subscription + published → "● Live at /sites/{slug}" → "View Live". "Unpublish" result **(not shown)**. Plan unchanged.
19. **Admin suspension → appeal** (S06 §10c, §10l): admin user detail → reason + message + email checkbox → "Confirm Suspension" → W: account block, business/agents/catalog/widgets disabled → E: suspension email (`accountBlocked.ts`) → user redirected to `/blocked` → appeal with documents → admin Appeals (Pending) → approve/deny/request info → E: appeal notifications / `accountUnblocked.ts`. Everything after "Confirm Suspension" **(not shown in video — design needed)**.
20. **New business setup** (S06 §1–6): Flow 9 → Settings profile/hours/Stripe → AI Agents activate template (Clara) → Services from catalog → Knowledge FAQs from templates → assign services → Website design/publish with agent → widget live.
21. **Excel import** (S02 §4i): Import Excel → Template download → upload → preview "✓ n rows ready" → "Import n Item(s)" → items created (no photos).
22. **Create catalog item** (S02 §4h): "+ Add Item" → form → "Create Item" → detail page, toast "Item created"; item available to AI (if active), storefront (if enabled), marketplace, deposit button (if deposit set).
23. **Role switching** (S04 §10, S05 §0, §9): dashboard top-bar "Client Portal" / Settings "Open Portal" → `/portal/appointments` (no re-login); portal "Agent Dashboard" → `/dashboard`; `/catalog` "Agent Login" → `/dashboard`; portal Sign Out → `/`.

---

## 5. Emails

All app emails from Resend sender "onboarding" (CS env `RESEND_FROM_EMAIL`; dev override `RESEND_DEV_OVERRIDE_TO`). Layout: light pink page, centered ~620px card, dark-red→black gradient header with title + business name, pink details box with dark-red uppercase labels, footer.

| Trigger | Recipient | Subject | Key body fields |
|---|---|---|---|
| Appointment booked (voice, widget form, Agent Studio, item Schedule) | Customer | "{Term} Confirmed — {Business}" | Header "✓ {Term} Confirmed" + business; "Hi **{Name}**," "Your test drive has been successfully booked. Here are your details:"; DATE & TIME ("Wednesday, October 14, 2026 at 1:00 PM GMT+5:30"), ITEM / SERVICE, BUDGET RANGE, LOCATION (business address), CONTACT (business phone · email); "If you need to reschedule or cancel, please contact us at least 24 hours in advance. You can also manage your bookings through our client portal."; button "View in Client Portal →" (`/portal`); "This email was sent by {Business} via CallFlow AI" |
| Appointment booked | Business owner | "New {Term} — {Name} on {Mon D, YYYY}" | Preview "📅 New {Term} Booked {Business} A new test drive has been booked…" (body not opened) |
| Mark Complete | Customer | "{Term} Completed — {Business}" | "★ {Term} Completed {Business} Hi {Name}, Thank you for meeting with us! …" |
| Mark Complete (status change) | Owner/status notice | "[CallFlow AI] {Term} completed — {Business}" | Preview "{Term} Update {Business} — CallFlow AI Client {Name} {phone}…" |
| Client reschedules | Customer | "{Term} Rescheduled — {Business}" | "📅 {Term} Rescheduled {Business} Hi {Name}, Your test drive has been res…" |
| Client reschedules | Owner | "[CallFlow AI] {Term} Rescheduled — {Name}" | "{Term} Update {Business} — CallFlow AI Client {Name} {phone}…" |
| Client cancels | Owner | "[Cancellation] {Name} cancelled their {term} — {Ddd, Mon D, h:mm A}" | "{Term} Cancelled {Business} {Name}…" |
| Client cancels | Customer | "{Term} Cancelled — {Business}" | "✕ {Term} Cancelled {Business} Hi {Name}, We're sorry, your test drive has been…" |
| Deposit paid | Owner | "New Booking Deposit — {Name} reserved {Item}" | "New Booking Deposit Received …" |
| Deposit paid | Customer | "Booking Deposit Confirmed — {Item}" | "Item Booked! {Business} Hi {Name}, Your booking depos…" |
| Order status changed | Buyer | "Order Update — {Status}: {Item}" | "Order Update {Business} Hi {Name}, Your order for {Item} has been up…" |
| Staff replies to ticket | Client | "Re: {ticket subject} — {Business}" | "Support Reply {Business} Hi {Name}, The support team has replied to your…" |
| Client registers | Client | "Confirm your email address" (Supabase Auth) | "Follow the link below to confirm this email address and finish signing up." + "Confirm email address" |
| Account suspended | User | — | **(not shown — design needed)**; uses "MESSAGE SHOWN TO USER" (`accountBlocked.ts`) |
| Account unblocked / appeal updates | User | — | **(not shown — design needed)** (`accountUnblocked.ts`, `appealNotifications.ts`) |
| Inquiry created / replied | Owner / client | — | **(not shown — design needed)** (`inquiryNotification.ts`) |
| Order placed, payments (cash/online), plan upgrade, website subscription | — | — | **(not seen in video — design needed / confirm if sent)** |

Mark Complete toast "Email sent to {email}" confirms customer email on status change. CS lists `appointmentStatus.ts` (rescheduled/cancelled/completed) and `reservationConfirmation.ts` (deposit).

---

## 6. Notifications

Shown: dashboard `/dashboard/notifications`, bell badge in top bar, red count badge on sidebar "Notifications". Tabs All / Unread / Appointments. Grouped by day. Badge (type pill) colours: Appointment red, Payment Updated amber, New Order blue, Inquiry purple, New Booking blue, Cancelled (colour not stated).

| Title | Badge | Description template | Trigger |
|---|---|---|---|
| "New {Term} Booked" | Appointment | "{Name} booked {Service} for {Ddd, Mon D, h:mm A}" / "{Name} booked a test drive for {…}" | any appointment created |
| "{Term} Completed" | Appointment | "{Name}'s test drive is marked complete" | Mark Complete |
| "{Term} Cancelled by Customer" | Cancelled | "{Name} cancelled their test drive" | portal cancel |
| "{Term} Rescheduled" | Payment Updated (as seen) | "{Name} rescheduled from {old} to {new}" | portal reschedule |
| "Payment Received" | Payment Updated | "{Name} paid $X online for their test drive" | portal online pay |
| "Cash Payment Selected" | Payment Updated | "{Name} will pay $X in cash for their test drive" | portal cash choice |
| "Payment Updated" | Payment Updated | "Payment status changed to cash — $X received" | business Mark as Cash Paid |
| "New Order Received" | New Order | "{Name} purchased {Item} for $X" | order |
| "New Catalog Inquiry" | Inquiry | '{Name} asked about "{Item}"' | Ask a Question |
| "New Booking Deposit Received" | New Booking | "{Name} paid a $X deposit for {Item}" | deposit |

DB enum seen (CS §5): `new_order, new_booking, new_appointment, appointment_cancelled, appointment_updated, …`. Client-side notifications: none seen. Admin notifications: none seen.

---

## 7. Data model implied

Tables from CS §5 in bold; fields = observed in UI/notes. Every table tenant-scoped by `business_id`.

- **businesses**: id, owner_id, name, slug (unique; storefront slug `name-xxxx`, website slug separate in agency_websites), phone, email, address, city, state, zip, website, logo_url, timezone (default America/New_York; UI default browser tz), currency (USD), is_active (admin "Deactivate Business"), industry_id (default `other`), plan (free/pro/business), stripe_publishable_key, stripe_secret_key (encrypted), created_at, updated_at.
- **business_hours**: business_id, day_of_week (0–6), is_open, open_time, close_time.
- **users / client_profiles**: auth user (email, verified, joined, last sign in, role AGENT/CLIENT, status active/suspended); client_profiles: user_id, full_name, email, phone, created_at ("Portal Since").
- **agents**: id, business_id, name, voice (marin, cedar, alloy, ash, ballad, coral, echo, sage, shimmer, verse), personality (professional/friendly/formal/casual), interruption_sensitivity (low/medium/high), language (60+, "en"), greeting, system_prompt, is_active, template_key, max_duration (600s), created_at.
- **agent_services**: agent_id, service_id.
- **services**: id, business_id, name, description, duration_minutes, price_type (fixed/range/starting_at/call_for_price), price, is_active, sort_order.
- **faqs** (expected): id, business_id, question, answer, category.
- **widgets** (expected): id, business_id, agent_id (nullable = default first active), name, position (bottom-right …), color, greeting, theme (dark/light), is_active, interactions, impressions.
- **catalog_items**: id, business_id, item_type (service/product/listing in UI; schema enum also package, class, consultation, membership, estimate, review, custom, event, appointment), title, description, category, price, price_type, status (active/inactive/sold/completed), is_active / visible_to_ai (separate from status), is_featured, storefront_enabled, images[] (first = cover), features[], details (key/value list), agent_id (nullable), deposit_amount (nullable), address, city, state, zip, created_at.
- **catalog_views** (exists; usage not shown), **analytics_events** (exists; usage not shown).
- **catalog_inquiries**: id, item_id, business_id, client name/email/phone, message, reply, replied_at, status (pending → replied), created_at.
- **item_bookings** (deposits): id, item_id, business_id, client name/email/phone, deposit_amount, stripe_payment_intent_id, status (confirmed; others not shown), scheduled_at, created_at.
- **item_orders**: item_id, business_id, buyer_email, buyer_name, buyer_phone, purchase_price, stripe_payment_intent_id, payment_status (pending/paid/failed/refunded), status (pending/confirmed/completed/cancelled), ship-to address, notes, tracking_number, carrier, order number ("33759635").
- **order_events** (expected): order_id, type (shipped, delivered, …), title, description, location, created_at.
- **appointments**: id, business_id, agent_id, service_id (nullable → "General"/"General Appointment"), item_id/interest text, customer_name, customer_email, customer_phone, budget, notes, scheduled_at, duration_minutes, status (pending/confirmed/completed/cancelled), payment_status (unpaid / cash / paid), payment_method, amount_paid, conversation_id, created_at.
- **conversations**: id, business_id, agent_id, caller_name, caller_phone, caller_email, status (active/completed; admin filters also in progress/failed), duration_seconds, sentiment (positive/neutral/negative), booked flag / appointment_id, source (voice/form), started_at.
- **conversation_messages**: conversation_id, role (assistant/user), content, created_at.
- **leads**: id, business_id, conversation_id, name, email, phone, interest, status (new/contacted/qualified/converted/lost).
- **notifications**: id, business_id, type, title, description, is_read, created_at.
- **support_tickets / support_messages** (expected): ticket (id, business_id, client_user_id, subject, status open/in_progress/resolved/closed, created_at); message (ticket_id, sender role client/staff, body, attachment url/name/size, created_at).
- **subscriptions** (expected): business_id, plan, status (active/canceled), period_start, period_end, mrr, stripe ids.
- **agency_websites**: business_id, template (clarity/pulse/serenity), primary_color, secondary_color, font, slug (unique), agent_id, content JSON (branding, hero, about, services[], team[], testimonials[], partners[], faq[], contact, footer), is_published, subscription status/period ($29).
- **account_blocks**: user_id, internal_reason, user_message, send_email, created_by, created_at.
- **account_appeals**: user_id, message, documents, status (pending/approved/denied/info_requested), admin response.

Relationships: business 1–n agents, services, faqs, widgets, catalog_items, appointments, conversations, leads, notifications, tickets, orders; agent n–n services; widget → agent; website → agent; catalog_item → agent (optional); appointment → customer by email (client_profiles), → conversation; client user ↔ business owner can be the same email.

---

## 8. Industry presets

### 8.1 Industries (Settings select & marketplace filter; 12)
🏠 Real Estate · ⚖ Legal Services · 🏥 Medical & Healthcare · 🚗 Auto Dealership · 💇 Salon & Spa · 💪 Fitness & Wellness · 📚 Education & Tutoring · 🔧 Home Services · 🛡 Insurance · 🏨 Hospitality & Travel · 🛍 Retail & Shopping · 🏢 Other Business (default).
Only Auto Dealership, Medical & Healthcare and Other Business were seen in use; all presets for the other 9 **(not shown — design needed)**.

### 8.2 Terminology — see §1.4.

### 8.3 Catalog presets (Auto Dealership, S02 §4g–h)
- Item types: Vehicle Listing (listing) · Service / Repair (service) · Accessory / Part (product).
- Category chips: New Vehicles, Used Vehicles, Certified Pre-Owned, Electric & Hybrid, Trucks & SUVs, Sedans, Sports Cars, Luxury, Fleet, Oil Change & Lube, Brakes & Tires, Body & Collision, Accessories.
- Feature chips: Carfax Certified, One Owner, No Accidents, Warranty Included, Low Mileage, Heated Seats, Backup Camera, Bluetooth, Sunroof, Navigation, Lane Assist, Apple CarPlay, Android Auto, All-Wheel Drive, Remote Start, Third Row, Tow Package, New Brakes, New Tires.
- Additional Details keys: Vehicle Listing — Year, Make, Model, Trim, Mileage, Exterior Color, Interior Color, Transmission, Engine, Fuel Type, VIN, Stock #; Service / Repair — Service Type, Estimated Time, Parts Included, Warranty on Work; Accessory / Part — Brand, Condition, Part Number, Compatible With.
- Other industries' catalog presets **(not shown)**.

### 8.4 Service templates
**Auto Dealership — "15 services across 7 specialties"** (S04 §1b)
| Specialty | Services (description; price; duration) |
|---|---|
| New Vehicles · 3 | New Vehicle Test Drive ("Scheduled test drive of a new model with a product specialist to experience all features first-hand."; $20.00; 60) · New Vehicle Delivery Appointment ("Final purchase and delivery appointment to complete paperwork, review features, and drive home in your new vehicle."; 90) · New Vehicle Inventory Tour ("Guided tour of all current new inventory with a product specialist to compare trims, colors, and packages."; 45) |
| Used Vehicles · 2 | Used Vehicle Test Drive ("Guided test drive of a pre-owned vehicle with full inspection walkthrough and vehicle history review.") · Certified Pre-Owned Walkthrough ("Detailed walkthrough of a CPO vehicle including inspection report, warranty details, and remaining coverage."; 45) |
| Finance & Trade-In · 3 | Finance & Trade-In Consultation · Trade-In Appraisal ("Free market appraisal of your current vehicle…") · Lease vs Buy Consultation |
| Service & Maintenance · 3 | Vehicle Service Appointment (Call for Price; 60) · Oil Change & Multi-Point Inspection ("Full synthetic or conventional oil change with 27-point vehicle inspection and tire rotation."; Starting at $49.00; 45) · Recall & Warranty Repair ($0.00; 60) |
| Electric & Hybrid · 2 | EV Consultation · EV Charging Setup Consultation |
| Accessories & Upgrades · 1 | Accessories & Customization Consultation ($0.00; 30) |
| Fleet & Business · 1 | Fleet Sales Consultation (Call for Price; 60) |

Prices/durations not listed above were not readable.

**Medical & Healthcare — "17 services across 9 specialties"** (S04 §10a, S06 §5), all "Call for Price"
| Specialty | Services |
|---|---|
| General Practice · 3 | New Patient Appointment (60; "Comprehensive initial visit including health history review, physical exam, and care plan development.") · Follow-Up Visit (30) · Sick Visit / Urgent Care Appointment (30) |
| Preventive Care · 3 | Annual Wellness Exam (60) · Vaccination Appointment (20) · Health Screening Panel (45) |
| Telehealth · 1 | Telehealth Consultation (20 or 30 — **Variant**) |
| Mental Health · 2 | Mental Health Evaluation · Therapy Session (50) |
| Physical Therapy · 2, Specialty Care · 2, Lab & Diagnostics · 2, Women's Health · 1, Pediatrics · 1 | names **not shown** |

### 8.5 FAQ templates
- **Auto — "17 pre-written Q&As across 8 topics"**: Test Drives · 3 ("How do I schedule a test drive?", "What do I need to bring for a test drive?", "Can I take an extended test drive or overnight test drive?"); Financing · 3 ("Do you offer financing?", "What credit score do I need to get approved?", "What is the difference between leasing and buying?"); Trade-In · 2 ("Can I trade in my current vehicle?", 2nd unreadable); Inventory · 2; Service · 2 ("Do you have a service department?" — answer "Yes, our certified service department handles everything from routine maintenance and oil changes to major repairs and warranty work. We use genuine manufacturer parts and our technicians are factory trained and certified."); Warranty · 1; Electric Vehicles · 2 ("Do you offer electric vehicles and what incentives are available?"); Purchasing · 2. Unlisted questions/answers **not shown**.
- **Medical — "17 … across 8 topics"**: Appointments · 5 ("How do I book an appointment?", "What should I bring to my first appointment?", "What is your cancellation policy?", "How do I request an urgent or same-day appointment?", "Can I request a specific doctor?"); Insurance · 3 ("Do you accept my insurance?", …); Services · 2; Results · 2; Prescriptions · 2; Preventive Care · 1; Referrals · 1; Billing · 1.
- CS §8.3 narrated generic topics (getting started, appointments, pricing, qualification, hours, payment) — not shown on screen.

### 8.6 Agent templates
| Template | Activated name | Tag | Subtitle / specialty | Capabilities (visible) | Best for | Voice · personality · interruption |
|---|---|---|---|---|---|---|
| Rex (orange) | "Rex – Sales Coordinator" | Auto Dealers | Automotive Sales Coordinator / Vehicle Sales & Test Drive Booking | Test drive booking, Vehicle availability check, Trade-in inquiry intake, +2 more | New car dealerships, Used car lots | Echo · Friendly · high |
| Alex (grey) | "Alex – Business Assistant" | Any Business | General Business Receptionist / General Inquiry & Appointment Handling | Appointment booking, General inquiry handling, Message taking, +2 more | Any service business, General purpose reception | Alloy · Professional · medium |
| Clara (teal) | "Clara – Patient Coordinator" | Healthcare | Medical Receptionist / Patient Scheduling & Health Inquiries | Appointment booking, Symptom triage routing, Insurance verification intake, +2 more | Medical clinics, Specialist offices | Shimmer · Friendly · high |
- Rex greeting: "Hey, thanks for calling {Business}! I'm Rex, the sales coordinator here. Whether you're looking to schedule a test drive, check on vehicle availability, or have questions about our current inventory, I'm here to help. What brings you in today?"
- Rex system prompt: "You are Rex, an enthusiastic and helpful AI automotive sales coordinator. Your goal is to engage callers, understand their vehicle needs, and book a test drive or dealership visit. BOOKING FLOW: 1. Find out what type of vehicle they are interested in (new, used, certified pre-owned, EV, truck, SUV, etc.) 2. Collect key preferences: make, model, budget range, and any must-have features 3. Ask if they have a trade-in vehicle 4. Collect full name and phone number 5. Check availability and schedule a test drive or consultation with a sales advisor. Be upbeat and knowledgeable. Help callers feel excited about finding their next vehicle. Never pressure — be helpful and let the experience speak for itself."
- Alex/Clara greetings & prompts, hidden "+2 more" capabilities, and templates for other industries (CS §7 narrates Receptionist, Website assistant, Inquiry, Legal, Real estate "Alexis") **(not shown — design needed)**.

---

## 9. Plans & limits

| Plan | Price | In-app features (Plan page / Upgrade modal) | Landing card features |
|---|---|---|---|
| Free | "Free" / $0, "Free forever" | 1 AI agent · 5 bookings total · Basic voice widget · Email support | 1 AI voice agent · 5 bookings · Appointment booking automation · Lead & callback capture · Analytics dashboard · Embeddable call widget; button "Start Free"; "Everything you need to get started." |
| Pro | $49/month | 10 AI agents · Up to 99 bookings · All voice features · Priority support · Website builder | 10 AI voice agents · 99 bookings · same 4; "MOST POPULAR"; "For growing businesses with more agents."; "Get Started" |
| Business | $199/month | Unlimited AI agents · Unlimited bookings · All Pro features · Dedicated support · Custom integrations | Unlimited AI voice agents · Unlimited bookings · same 4; "For multi-location and high-volume businesses." |
| Website Builder add-on | $29.00/month | 3 professional website templates · Full content & brand editor · AI voice widget embedded · Published at your custom URL · Renew anytime — cancel anytime | — |
- Limits enforced: agents (banner "Agent limit reached (n/max) on Free plan", New Agent/Activate → Upgrade modal); bookings (usage bar "4 / 5"; behaviour at limit **not shown — design needed**). Approaching-limits banner near limit.
- Pro period 30 days ("Renews 11/4/2026" after Oct 5). Admin MRR = $49 per Pro.
- Platform Stripe (env) charges plans & website subscription; tenant Stripe (Settings) receives deposits, appointment payments, (orders).
- **Variant:** CS §6 said Pro "~100" bookings → use 99. CS narrated Business "1.99" → $199. Pro lists "Website builder" yet the $29 subscription is separate; Health Care (Free) paid $29 — whether Pro includes publishing without $29 **(not shown — design needed)**. Env names: `NEXT_PUBLIC_WEBSITE_BUILDER_PRICE_USD=29`, `NEXT_PUBLIC_FREE_PLAN_NAME`… (CS §6).

---

## 10. Gaps (not shown / unreadable / design needed)

Auth & roles
- Business sign-up page `/signup` and onboarding/industry step; "Get Started"/"Start Free" targets; "Watch Demo" target.
- Admin login `/admin/login`; `/blocked` page + appeal form; post-suspension and appeal review UI; "Deactivate Business" result; unsuspend.
- Forgot password (absent everywhere).

Dashboard
- Account menu, bell dropdown, ⌘K search.
- Storefront Inquiries / Bookings / Orders tabs and the inquiry reply UI.
- Order creation (product purchase checkout), "Add Fulfillment Info", order status & tracking-event type options.
- Leads list rows, lead detail and status changes (never populated).
- {Appointments} "+ New {Term}", red clock action, status select options, business re-approval of rescheduled (pending) bookings; "View" link in Customers history.
- "All Statuses" options (catalog, call log, appointments); Price Type "range" min/max inputs; catalog delete confirmation; photo lightbox "View All", "Add Photos" on detail page.
- Agent "+ New Agent" custom-create flow, template "Preview", agent row toggle meaning, Agent Studio Configure below-the-fold (Language, Save); full language list after "Korean".
- Custom FAQ modal, FAQ template "Preview"; second Trade-In FAQ; most FAQ answers; Auto Inventory/Warranty/Purchasing questions; medical non-General/Preventive services names.
- Widget Position options, Font options, Website Footer fields, Partners add-link label, Website "Unpublish" behaviour; Clarity/Pulse lower sections.
- Plan downgrade/cancel; success toasts after Stripe payments (plan, website); booking-limit enforcement behaviour.
- Support "tickets with admin" (CS narration).
- Industry wording/presets for the 9 unseen industries (terms, item types, chips, details keys, services, FAQs, agents, greetings).
- Analytics Outcome Split other slices; Overview step-completion rules.

Portal
- `/portal/bookings` and `/portal/reservations` routes (inferred / folder only); booking statuses beyond Confirmed; unreplied inquiry label; online payment success screen; ticket target business when client has several; whether anonymous visitors can use item-page modals.

Admin
- Payments page; System "Actions" card; plan/pricing editor; where website subscriptions are listed; analytics axis labels.

Emails
- Bodies of owner "New {Term}" email and all non-confirmation emails; emails for order placed, payments, plan/website subscription, inquiries, suspension/appeals.

Known bugs in the original (decide: copy or fix)
- Dark widget header stuck on "Connecting..."; Leads top bar shows "Dashboard"; catalog row titles nearly invisible; public storefront "ALL OFFERINGS (0)"; My Bookings PRICE shows item price not deposit; Customers TOTAL REVENUE / "Paid" ignore cash; drawer still "Unpaid" after Confirm Cash; table not refreshed immediately after Mark Complete; Widget template "Teal" label vs red colour; booking calendar disabled Sundays though hours open Sunday; widget greeting and Rex prompt not industry-matched; landing footer/snippet/email say "EstateCall" (app.estatecall.ai, hello@estatecall.ai); Overview catalog images mismatched (demo data); duration said 60 min by AI vs 45 min booked.

Data/variants resolved
- Plan pill FREE (S02–S04) vs PRO (S01, S06+): time difference — PRO after upgrade at ~38:25.
- Website already live in S04 vs paywall in S06: S06 shows the $29 flow for a new business; S04 CarFix had published earlier.
- Notification date "Tue, Oct 6, 11:00 AM" (one read "Oct 8"); Health Care phone 08748626244 vs 09748626244; landing chip "<1s" vs "<2s" and "$800k" vs "$500k"; agent tag "services" vs "sessions"; Telehealth 20 vs 30 min; admin "Latest 5 paid activations" vs "Latest 5 plan activations".
