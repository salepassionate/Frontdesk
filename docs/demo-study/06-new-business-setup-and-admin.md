# Segment 06 — New business setup (User One / "Health Care") + Admin panel (54:30 – 1:04:30)

Source: https://www.youtube.com/watch?v=f61j4ExLAPs — frames drawn onto a canvas overlay (full frame ≈ 0.46x of native 1728x1080; quadrant views ≈ 0.75–0.93x).
Naming follows segments 01–05. Dashboard shell (sidebar, top bar, dark theme, red accent) = segment 02 §2a/§2b. Screens already fully documented in 04 (Settings tabs, Services/Knowledge catalog cards, Website Builder, Plan modal) are only described here where they differ.

## 1. Fresh business account — Overview "Setup required" state (54:30 – 54:40)

- Account "User One" just activated (agent + client on same email). Sidebar business card: avatar tile "US" (red), name "User One", plan pill "FREE" + red dot, pulse icon at right.
- Sidebar for industry "Other Business" (the default for new accounts): OPERATIONS — Overview, Analytics, Catalog, Storefront, Orders, Call Log, Leads, **Appointments**, Schedule, **Clients**; TOOLS — AI Agents, Services, Knowledge, Widget, Website; ACCOUNT — Plan, Notifications, Support, Settings; bottom Sign Out. (Auto Dealership used "Test Drives"/"Customers"; Healthcare uses "Appointments"/"Patients".)
- Overview = "SETUP REQUIRED" hero + 4 step cards (identical to 05 §… "Welcome to CallFlow AI"): STEP 01 "Complete Your Business Details" → "Go to Settings >" (green); STEP 02 "Add Your Catalog Items" → "Add Catalog Items >" (red); STEP 03 "Create an AI Voice Agent" → "Create Agent >" (purple); STEP 04 "Embed on Your Website" → "Get Embed Code >" (orange). Right of "Complete these steps to go live" small grey "0 / 4 complete". Bottom card "WHAT YOU GET AFTER SETUP": Live Catalog Items / Auto Bookings / Full Transcripts / Live Analytics.
- Top bar: "Client Portal" pill (blue), search "Search… ⌘K", bell, user pill "US User One ⌄".

## 2. Settings for the new business (54:40 – 55:50) — differences from 04 §10

### 2a. Business Profile defaults (new account)
- "Business Name *" prefilled with the user's name "User One" (real value, not placeholder).
- "Phone Number" placeholder "(555) 000-0000"; "Email Address" placeholder "info@yourbusiness.com"; "Website" placeholder "https://yourbusiness.com"; "Industry" default "🏢 Other Business".
- Business Location placeholders: Street "123 Realty Street, Suite 100", City "Austin", State "TX", ZIP "78701".
- Regional Settings default already "Asia/Calcutta" + "USD — US Dollar" (browser-detected timezone probably).
- Presenter fills: Business Name "Health Care", Phone "08748626244", Email "indianblockchaincoders@gmail.com" (browser autocomplete dropdown), Website "https://www.theblockchaincoders.com/SourceCode", Industry "🏥 Medical & Healthcare", Street "Marine Engineer Office", City "Kolkata", State "West Bengal", ZIP "123456"; Timezone stays Asia/Calcutta. Focused / filled inputs get a red border and slightly lighter (blue-grey) fill.
- "✓ Save Changes" → toast (profile saved). Immediately: sidebar card name → "Health Care" (avatar "HE"), top-right user pill → "HE Health Care", sidebar "Clients" → "Patients".

### 2b. Business Hours (55:20 – 55:35)
- Default for a new business: all 7 days ON — Sun 08:00 AM–05:00 PM (9h), Mon–Fri 09:00 AM–06:00 PM (9h), Sat 10:00 AM–04:00 PM (6h); summary "Open 7 days a week" + chips S M T W T F S.
- Presenter edits Sunday to 10:00 AM → 03:00 PM (time input is a native segmented time field: hour/minute/AM-PM segments highlight when edited); computed hours updates to "5h".
- "✓ Save Hours" → toast **"Business hours saved"** (bottom-right dark toast with green check-circle, × close).

### 2c. Stripe Payments — NOT connected state (new) (55:35 – 55:50)
- Status box (amber-tinted, amber "!" circle icon): **"Not connected — clients can only pay cash"** / "Enter your Stripe API keys to enable online appointment payments."
- Inputs: "Publishable Key (starts with pk_)" (pasted `pk_test_51N2…`), "Secret Key (starts with sk_)" (masked bullets, "Show" link red).
- Button label in this state: **"Connect Stripe"** (red, shows spinner while saving) + note "Get your keys at dashboard.stripe.com → Developers → API Keys".
- Result: toast **"Stripe payment keys saved"** / "Clients can now pay online via your Stripe account"; status box turns to "Stripe connected — clients can pay online"; secret input placeholder "•••• (enter new key to update)"; button becomes "✓ Update Stripe Keys" (as 04 §10c).
- Info block "Two Stripe accounts — how it works" same as 04.

## 3. Overview after setup — empty data state (55:50 – )

- Header: building tile + "Good afternoon" (time-of-day greeting) / "Health Care" (business name, grey); red-outlined pill **"● NO AGENTS ACTIVE"**; right "⟳ Refresh" (red ghost).
- 5 stat cards (each with coloured top border + icon tile): "0" Catalog Items (red), "0" Total Conversations (green), "0" Bookings (orange), "0%" Conversion Rate (green), "0:00" Avg. Call Duration (purple).
- "Conversation Trend" / "Last 14 days · calls & bookings" line chart (x axis Sep 22 … Oct 5, y 0–4), legend "— Calls" (red) "— Bookings" (orange); hover tooltip card "Sep 26 / Calls : 0 / Bookings : 0" with vertical cursor line.
- "Today's Activity" card: rows Today's Calls 0 (red), This Week 0 (purple), Callbacks Requested 0 (orange), Active Agents 0 (red), Available Items 0 (red).
- "Catalog Items" / "0 total · 0 active" + "→ Manage" button; empty state with box icon.
- Status-bar hover shows `localhost:3000/dashboard/agents` (AI Agents route).

## 4. AI Agents — empty state + industry-filtered templates (56:00 – 56:20)

- Top bar: robot tile + "AI Agents" / "Configure voice agent personalities".
- Card "Active AI Agents (0/1)" / "Your deployed voice agents handling client calls"; right "+ New Agent" (solid red). **Empty state**: robot icon tile, "No agents yet", "Pick a pre-built agent below or create a custom one", red "+ New Agent" button + grey text "or choose a template ↓".
- "AI Agent Templates" / "Choose a specialist and activate in one click"; right red-tinted pill "2 agents available".
- Templates are filtered to the business industry (Healthcare) + the generic one. Filter pills: "All" (active = red), "Patient Scheduling & Health Inquiries · 1", "General Inquiry & Appointment Handling · 1".
- Template cards:
  - **Clara** — "Medical Receptionist" (teal/blue subtitle) — "Patient Scheduling & Health Inquiries" (grey); tag pill top-right "Healthcare" (teal); capability chips "Appointment booking", "Symptom triage routing", "Insurance verification intake", "+2 more"; "Best for: Medical clinics, Specialist offices"; footer "🎙 Shimmer · Friendly"; buttons "+ Activate Agent" (teal-blue gradient — template accent colour) and "Preview" (ghost).
  - **Alex** — "General Business Receptionist" / "General Inquiry & Appointment Handling"; tag "Any Business" (grey); chips "Appointment booking", "General inquiry handling", "Message taking", "+2 more"; "Best for: Any service business, General purpose reception"; "🎙 Alloy · Professional"; "+ Activate Agent" (slate-grey gradient), "Preview".
- Activate Clara (56:10) → amber banner on top "🔒 Agent limit reached (1/1) on Free plan" + "Upgrade Plan" (dark red button); header "Active AI Agents (1/1)"; row: mic tile, "Clara – Patient Coordinator" + "Active" (green pill), meta "Voice: shimmer · friendly · high interruption" + amber pill "No services assigned"; row actions "▷ Test" (red ghost), phone-off/hang icon (red), pencil, trash (red). Toast: '"Clara – Patient Coordinator" activated — assign services in Edit'. Template card button → "⊘ Already Active" (red-tinted, disabled).

## 5. Services & Knowledge for Healthcare (56:20 – 57:15)

- Services page "Service Catalog" / "17 services across 9 specialties — click to add"; pills: All Specialties · 17, General Practice · 3, Preventive Care · 3, Telehealth · 1, Mental Health · 2, Physical Therapy · 2, Specialty Care · 2, Lab & Diagnostics · 2, Women's Health · 1, Pediatrics · 1 (same as 04 §10a list).
  - General Practice: New Patient Appointment (60 min), Follow-Up Visit ("Scheduled visit to review test results, medication management, or ongoing condition monitoring.", 30 min), Sick Visit / Urgent Care Appointment ("Same-day or next-day appointment for acute illness, injury, or sudden onset symptoms requiring prompt evaluation.", 30 min).
  - Preventive Care: Annual Wellness Exam ("Comprehensive preventive health screening including vitals, labs, and wellness counseling.", 60 min), Vaccination Appointment ("Scheduled immunization visit for flu, COVID-19, travel vaccines, or routine childhood and adult immunizations.", 20 min), Health Screening Panel ("Targeted screening for diabetes, cholesterol, blood pressure, cancer markers, and other preventive indicators.", 45 min).
  - Telehealth: Telehealth Consultation ("Virtual video or phone appointment for non-emergency medical questions and care management.", 20/30 min).
  - Mental Health: Mental Health Evaluation ("Initial psychiatric or psychological evaluation to assess needs and develop a treatment plan."), Therapy Session ("Individual therapy session with a licensed counselor or psychologist for ongoing mental health support.", 50 min).
  - All priced "Call for Price".
- Presenter multi-selects cards (selected = red border + red filled check) → "Add N Selected" → services list; deletes one (trash) → toast **"Service deleted"**. Final list "4 services in your catalog": New Patient Appointment (60 min · Call for Price), Follow-Up Visit (30 min · Call for Price), Vaccination Appointment (20 min · Call for Price), Health Screening Panel (45 min · Call for Price).
- Knowledge (top bar "Knowledge Base" / "Train your AI with Q&A pairs"): **empty state** "No FAQs yet" / "Add common client questions so your AI can provide accurate information on every call".
  - "FAQ Templates" / "17 pre-written Q&As across 8 topics — add in one click"; topic pills: All Topics · 17, Appointments · 5, Insurance · 3, Services · 2, Results · 2, Prescriptions · 2, Preventive Care · 1, Referrals · 1, Billing · 1.
  - Rows (one per question; left circular select icon — red X/filled when selected; right "Preview" ghost + "+ Add" red button): Appointments group (header right "Deselect all" when all selected): "How do I book an appointment?", "What should I bring to my first appointment?", "What is your cancellation policy?", "How do I request an urgent or same-day appointment?", "Can I request a specific doctor?"; Insurance group: "Do you accept my insurance?" …
  - Bulk: "Select all" on group → header button "+ Add 5 Selected" (red) + "Clear selection" link at right of search ("Search questions...").
- Back to AI Agents → pencil on Clara → Assign Services (same as 03 §8b) → Save → toast **"Agent updated"**; row pill changes from amber "No services assigned" to red "N services".

## 6. Website Builder — subscription paywall + purchase (57:20 – 58:20)

- `/dashboard/website` loads skeleton (4 small cards + 1 big card), then editor (same layout as 04 §4).
- **Unpaid state toolbar**: red globe tile + "Website Builder" + grey "🔒 Design free · upgrade to publish"; right buttons "✎ Edit"/"👁 Preview" toggle, "💾 Save" (red ghost), **"👁 Publish"** (solid dark red). Users can design for free but publishing requires the subscription.
- Defaults for a new business: template **Clarity** (white) selected; Primary "#991b1b", Secondary "#dc2626"; Font "Inter (Sans)"; SITE URL "/sites/" + slug auto-generated from business name **"health-care"** "✓ Available"; AI AGENT "No agent". Preview header shows red heart logo + business name "Health Care", nav Services · About · Team · Contact, red pill "📞 (555) 123-4567"; hero "Now Accepting New Clients" pill, "Expert Service, Exceptional Results", "Book an Appointment →" + "Call Now", stats 10+ / 3k+ / 98%, image placeholder "Upload hero image in editor".
- **Publish → "Website Builder" payment modal** (centered, ~500px, dark, green-tinted gradient header):
  - Header: globe tile + "Website Builder" / "Monthly subscription · Secure card payment"; round × close.
  - First a loading state: red spinner + "Preparing secure checkout..." (creates Stripe PaymentIntent/subscription).
  - Then: "🛡 Payments secured by Stripe · SSL encrypted" (grey); summary card "Monthly Subscription" + **"$29.00"** (red, large); checklist (red check-circles): "3 professional website templates", "Full content & brand editor", "AI voice widget embedded", "Published at your custom URL", "Renew anytime — cancel anytime".
  - "BILLING DETAILS": full name, address line 1, row city + postal code, country select ("United States") — same fields as Plan upgrade modal (04 §6); test values "Daulat Hussain", "Marine Engineer Office", "Kolkata", "700023".
  - Stripe Payment Element: "Card number" (VISA icon), "Expiration date" (MM / YY), "Security code" (CVC), "Country" ("India").
  - CTA full-width red gradient **"💳 Pay $29.00"**.
- After payment (≈57:57): modal closes; toolbar now "● Live at /sites/health-care" (red), buttons "👁 Preview", "💾 Save", "Unpublish" (red-tinted), "↗ View Live" (green-tinted) — i.e. site auto-published on successful payment. No toast captured.
- Presenter then picks template **Pulse** ("Bold · Dark · Modern") → preview switches to dark (nav "Health Care" with pulse logo, links Services · About · Team · Testimonials · Contact, "📞 Call Now"; floating chips "AI Voice Assistant / ● 24/7 Available", "Quick Booking / Same day available"), sets AI AGENT = "Clara – Patient Coordinator", clicks Save → "Saved!".
- Plan page after this (58:25): still "Free Plan · Active", "AI Agents 1/1" (red full bar, "Agent limit reached · Upgrade"), "Bookings 0/5" → website subscription is independent of Free/Pro/Business plans.

## 7. Client Portal switch + logout (58:30 – 58:50)

- Settings shows saved profile (Health Care, 09748626244?, email, website, Medical & Healthcare). Presenter clicks top-bar "Client Portal".
- Portal `/portal/appointments` (05 layout): sidebar "My Account / CallFlow AI", account card (email "indianblockchainco…", "Client Account"), MY ACCOUNT: My Purchases, My Appointments (active), My Bookings, My Inquiries, Support, Browse Catalog; bottom "Agent Dashboard — Switch to your business dashboard" and "Sign Out — End your session" (red). Page "My Appointments" / email, "UPCOMING · 4" list (cards with date tile, status pills Confirmed/Pending/Paid (Cash)/Paid, actions Pay Now / Reschedule / Cancel) — client sees appointments across all businesses (CarFix appointments).
- Clicks "Sign Out" → public landing page `/` (hero "Your AI agent answers every ca…" typing animation, nav Features · How It Works · Pricing · Demo, "Sign In", "Get Started →").

## 8. Login as the admin-access account → CarFix dashboard (58:53 – 59:25)

- "Sign In" → `/login` split page (segment 02): right card "Welcome back" / "Sign in to your CallFlow AI account", "Email address" (`theblockchaincoders@gmail.com`), "Password" (masked, eye toggle), "→ Sign In" (red gradient), "LOOKING FOR:" "🏠 Client Portal" (blue) / "Create Account" (red). Left: "Your business's AI receptionist never sleeps." + 3 features + "SSL Secured · 99.9% Uptime".
- This account owns **CarFix** AND its email is in the admin list (System › admin emails) → it gets the normal tenant dashboard plus access to `/admin`. No admin link is shown in the tenant UI; the admin panel is reached by typing the URL.
- CarFix Overview (sidebar card plan pill briefly "FREE" while loading then "PRO"; Notifications badge "10"): Catalog Items "5 total · 4 active" cards (Premium Consultation Package $250 New York, NY; Wheel Alignment & Balancing $500; Car Battery $400; All-Season Car Tyres $99 — "Featured"/"Active" chips); "Recent Bookings" (avatar initials, name, phone, "· Budget: 4900", date-time right + status pill confirmed / completed / pending) + "→ View All"; "AI Agents" "2 of 2 active" — "Alex – Business Assistant" / "Rex – Sales Coordinator" each "● Live · Answering calls" + "→ Manage".

## 9. Tenant Support tickets — owner replies (59:25 – 1:00:10)

- Sidebar "Support" (`/dashboard/support`). Card "Support Tickets" / "Client support requests — reply to help them".
- Left list: ticket cards — title bold (ticket subject), sub-label (sender type "Client" or business name "CarFix"), status pill ("Open" red-tinted / "In Progress" amber / "Closed" grey), date "10/5/2026" right. Tickets: "@theblockchaincoders" (Client) and "Car" (CarFix). Selected card = red-tinted bg + border.
- Right pane header: subject (bold) + "CarFix · Opened 10/5/2026" (or "· Opened 10/5/2026"); right segmented status buttons **Open · In Progress · Resolved · Closed** (current one highlighted: Open red, In Progress amber, Closed grey outline).
- Thread: messages left-aligned for client with caption "Client · 4:47 PM" and dark bubble ("I want to create a support ticket because I want some more details about any product."); an attachment bubble (red image icon + filename "1.jpg"-like, red text). Staff messages right-aligned: caption "You (Staff) · 5:09 PM", solid red bubble ("Hey").
- Composer: full-width input "Type your reply... (Enter to send)" + square red send (paper-plane) button.
- Flow: open "@theblockchaincoders" ticket (msg "Want to test this feature that I'm creating in a support toolkit to see every single thing is working fine.") → type "Hey" + Enter → appears as staff bubble; click "In Progress" → list pill "In Progress"; then "Closed" → composer replaced by centered grey text **"This ticket is closed. Change status to reply."**
- Email to the client (Gmail, from "onboarding"): subject **"Re: @theblockchaincoders — CarFix"**, preview "Support Reply CarFix Hi User One, The support team has replied to your…". (Ticket subject is used in the email subject; business name appended.)
- Other recent inbox subjects visible (all from "onboarding"): "New Test Drive — User One on Oct 15, 2026", "Test Drive Confirmed — CarFix", "New Booking Deposit — User One reserved Wheel Alignment & Balancing", "Booking Deposit Confirmed — Wheel Alignment & Balancing" ("Item Booked! CarFix Hi User One, Your booking…"), "[Cancellation] User One cancelled their test drive — Tue, Oct 6, 11:00 AM", "Test Drive Cancelled — CarFix" ("✕ Test Drive Cancelled CarFix Hi User One, We're sorry, your test drive has been…"), "[CallFlow AI] Test Drive Rescheduled — User One", "Test Drive Rescheduled — CarFix", and from "Supabase Auth": "Confirm your email address" (→ auth is Supabase).
- Notifications page glimpse (≈59:34): "Notifications" + "10 new" pill / "19 total · 10 unread"; buttons "⟳ Refresh", "✓✓ Mark all read", "🗑 Clear read"; tabs "All 19", "Unread 10", "Appointments 6"; group "TODAY 19"; first row "New Test Drive Booked".

## 10. Admin panel `/admin` (1:00:15 – 1:04:30)

Reached by typing `localhost:3000/admin` in the address bar (browser history also shows `/admin/login`, `/admin/dashboard` → there is a dedicated admin login route and `/admin` redirects to `/admin/dashboard`).

### 10a. Admin shell
- Separate layout (not the tenant sidebar). Dark, slightly greyer sidebar (~250px of 1728) with no red gradient.
- Sidebar header: red rounded shield icon tile + "Admin Panel" (bold) / "PLATFORM CONTROL" (micro uppercase grey).
- Section label "NAVIGATION"; items (icon + label; active = red-tinted pill bg, red left bar, white text): **Dashboard** (grid), **Users** (users), **Businesses** (building), **Subscriptions** (card), **Payments** ($), **AI Agents** (mic), **Calls** (phone), **Appointments** (calendar), **Catalog** (box/bag), **Analytics** (bar chart), **Appeals** (chat bubble), **System** (gear). Bottom: divider + "↪ Sign Out".
- Top bar: left red dot + "Platform Admin" (grey); right pill with red avatar "TH" + "theblockchaincoders@gm…" (admin email).
- Routes seen: `/admin/agents`, `/admin/catalog` (hover status bar) → pattern `/admin/<section>`.
- Every page header: red-tinted icon tile + title (bold, ~24px) + count badge (red pill, e.g. "2") + grey subtitle. Tables: dark card, uppercase grey column headers, rows separated by subtle lines. Loading = grey skeleton bars.

### 10b. Dashboard ("Platform Overview")
- Title "Platform Overview" / "Real-time stats across all businesses"; right "Last updated: 5:09:38 PM" (grey; auto-refreshes, later 5:09:59 PM) + "⟳ Refresh" (red-tinted button).
- 6 stat cards in a row, each with coloured top border, outline icon top-left, red "↗ Live" chip top-right, big number, label, optional grey sub-label:
  1. "2" **Total Users** (red border, users icon)
  2. "2" **Total Businesses** (purple, building)
  3. "$49" **Est. Monthly Revenue** / "From active paid plans" (green, $)
  4. "2" **Active Subscriptions** (orange, card)
  5. "7" **Calls Today** / "Conversations started today" (blue, phone)
  6. "7" **Appointments Today** / "Bookings created today" (green, calendar)
- Two cards side by side:
  - **Recent Businesses** / "Latest 5 signups" (building icon right): rows = red avatar initials (HE, CA), business name bold, "email · City, State" grey, date right "Oct 5, 2026". Rows: Health Care — indianblockchaincoders@gmail.com · Kolkata, West Bengal; CarFix — theblockchaincoders@gmail.com · Kolkata, West Bengal.
  - **Recent Subscriptions** / "Latest 5 plan activations" (card icon): rows = business name + plan badge ("FREE" grey / "PRO" red) + "Active · Oct 5, 2026" (green "Active"); right amount "Free" (grey) / "$49/mo" (green bold).
- (No separate "live website subscriptions" list was visible on this dashboard in the frames sampled.)

### 10c. Users (`/admin/users`)
- Header "Users" + red count "2" / "All registered accounts"; right search "Search by email...".
- Filter pills (funnel icon first): "All (2)", "Active (2)", "Suspended (0)", "Agents (2)", "Clients (0)" — active pill red-tinted.
- Table columns: EMAIL · JOINED · LAST SIGN IN · ROLE · BUSINESS · STATUS · ACTIONS. Rows: indianblockchaincoders@gmail.com | Oct 5, 2026 | Oct 5, 2026 | "AGENT" (green pill) | Health Care | "Active" (green pill) | "↗ View" (dark button); theblockchaincoders@gmail.com | … | AGENT | CarFix | Active | View.
- **User detail** (`/admin/users/{id}`; skeleton first):
  - Header: "← Back" button, red avatar tile (user icon), email (bold large), below it the user UUID (mono grey, e.g. "7a2f37bd-2ffa-43a1-b9c6-39398bbbac63"), plan badge ("FREE" grey / "PRO" red).
  - 5 stat cards: **TOTAL CALLS** (blue number), **AVG DURATION** ("0m 0s", purple), **APPTS BOOKED** (green), **REVENUE** ("$0" / "$620", amber), **POSITIVE CALLS** ("—" / "0%", green).
  - Two cards: **Account** (key/value rows: Email, Verified → green "Verified" pill, Joined, Last Sign In, Status → "Active" pill) and **Business** (Name, Email, Phone, Location "Kolkata, West Bengal", Active → "Active" pill).
  - **Account Suspension** card (red warning icon): button "⚠ Suspend Account ⌄" (red-outlined). Clicking expands an inline panel (button becomes "⚠ Cancel ⌃"):
    - red heading "Suspend Account"; grey text "This will immediately ban the user, disable their business, AI agents, catalog items, and embedded widgets. They will be redirected to the suspended page."
    - "INTERNAL REASON (ADMIN ONLY) *" textarea, placeholder "Why is this account being suspended? (only admins see this)".
    - "MESSAGE SHOWN TO USER *" textarea, placeholder "This message will be shown to the user on the blocked page and in their email...".
    - checkbox (checked, red) "Send suspension email to user".
    - "Confirm Suspension" (solid red). Presenter did not confirm (cancelled) in this range.
  - **Recent Calls (N)** table: STATUS ("completed" green text) · DURATION ("—") · SENTIMENT ("—") · APPT? (green check-circle) · DATE ("Oct 5, 2026"). Empty: "No call logs".
  - **Recent Appointments (N)** table: CUSTOMER · SCHEDULED · STATUS (confirmed green / completed grey / pending amber / cancelled grey text) · AMOUNT (green "$0", "$600", "$20"). Empty: "No appointments". CarFix had 7 calls / 7 appointments (User One Oct 15 confirmed $0; CarFix Oct 15 confirmed $0; CarFix Oct 14 completed $600; User One Oct 9 pending $0; User One Oct 7 confirmed $20; User One Oct 6 cancelled $0; User One Oct 6 confirmed $0).

### 10d. Businesses (`/admin/businesses`)
- Header "Businesses" + "2" / "All registered businesses"; search "Search by name or email...". Skeleton table while loading.
- Columns: NAME · EMAIL / PHONE (two-line: email, phone grey) · CITY / STATE · PLAN (badge FREE grey outlined / PRO red) · STATUS ("✓ Active" green with check-circle) · CREATED · ACTIONS ("↗ View").
- Rows: Health Care | indianblockchaincoders@gmail.com / 09748626244 | Kolkata, West Bengal | FREE | Active | Oct 5, 2026; CarFix | theblockchaincoders@gmail.com / 1234567898 | Kolkata, West Bengal | PRO | Active | Oct 5, 2026.
- **Business detail**: "← Back", red building tile, name "CarFix" + slug "/carfix-paqk" (grey), badges "Pro" (red) + "Active" (green).
  - **Business Info** card: Email, Phone, Location, Website, Timezone ("Asia/Calcutta"), Created; full-width red-tinted button **"Deactivate Business"**.
  - **Subscription** card: Plan ("Pro" red pill), Status ("active" green pill), Period Start "Oct 5, 2026", Period End "Nov 4, 2026".
  - **AI Agents (2)**: small cards "Rex – Sales Coordinator" ✓ (green) / "echo · en"; "Alex – Business Assistant" ✓ / "alloy · en".
  - **Recent Calls (7)**: CALLER ("User One") · STATUS ("completed" blue pill) · DURATION · APPT (check) · DATE.

### 10e. Subscriptions (`/admin/subscriptions`)
- "Subscriptions" / "Plan overview across all businesses". 3 stat cards: "2" Active Subscriptions (red border, users icon), "$49" Total MRR (green, $), "1" Free Tier Users (grey/purple, gift icon).
- Filter tabs: All · Active · Canceled · Free.
- Columns: BUSINESS · EMAIL · PLAN (FREE outlined / PRO red) · STATUS ("Active" green) · PERIOD ("Oct 5, 2026 → —" / "Oct 5, 2026 → Nov 4, 2026") · MRR ("Free" grey / "$49/mo" green) · CREATED.

### 10f. Payments — sidebar item exists; page not opened in sampled frames.

### 10g. AI Agents (`/admin/agents`)
- "AI Agents" / "Manage all AI voice agents across businesses". Stat cards: "3" Total Agents, "3" Active (green).
- Card "All Agents": columns AGENT NAME (red initials avatar CL/AL/RE + name) · BUSINESS · VOICE (blue mono pill "shimmer"/"alloy"/"echo") · LANGUAGE (purple pill "en") · STATUS ("Active" green) · MAX DURATION ("600s") · CREATED ("Oct 5, 2026").
- Rows: Clara – Patient Coordinator | Health Care | shimmer; Alex – Business Assistant | CarFix | alloy; Rex – Sales Coordinator | CarFix | echo.

### 10h. Calls ("Call Logs")
- "Call Logs" / "All conversations across the platform". 4 stat cards: "7" Total Calls (red), "7" Today's Calls (blue), "—" Avg Duration (orange), "7" Appointments Booked (green).
- Filter tabs: All · Completed · In Progress · Failed.
- "All Calls (7)": columns CALLER (name + phone grey) · BUSINESS · AGENT ("—") · DURATION ("—") · STATUS ("Completed" green pill) · SENTIMENT ("—" pill) · APPT BOOKED (green check-circle) · CREATED ("Oct 5, 2026, 05:00 PM" …).

### 10i. Appointments
- "Appointments" / "All scheduled appointments across the platform". Stat cards: "7" Total Appointments (red), "0" Today (blue), "7" Upcoming (green), "$620" Revenue Collected (orange).
- Tabs: All · Upcoming · Completed · Canceled.
- "All Appointments (7)": columns CUSTOMER · EMAIL · BUSINESS · SCHEDULED AT ("Oct 15, 2026, 01:00 PM") · STATUS (Confirmed green / Completed blue / Pending amber / Cancelled grey) · PAYMENT ("Unpaid" grey / "Cash" grey / "Paid" green) · AMOUNT PAID ("$600", "$20", "—") · CREATED.

### 10j. Catalog (`/admin/catalog`)
- "Catalog" / "All catalog items across the platform". Stat cards: "5" Total Items (red), "4" Active (green), "5" Featured (orange), "5" Marketplace Enabled (blue).
- Search "Search by title or city...".
- "All Items (5)": columns TITLE · BUSINESS · CITY / STATE · PRICE (green) · TYPE ("Service" blue pill / "Product" purple pill) · STATUS ("Active") · FEATURED (orange star) · MARKETPLACE ("Yes" green) · CREATED.
- Rows: Premium Consultation Package | CarFix | New York, NY | $250 | Service; Wheel Alignment & Balancing | $500 | Service; Car Battery | $400 | Product; All-Season Car Tyres | $99 | Service; Premium Car Engine Oil | $50 | Service.

### 10k. Analytics
- "Analytics" / "Platform-wide trends and insights". 2x2 grid + full-width card:
  - **New Signups** / "Last 30 days" — bar chart (dashed red baseline, one tall red gradient bar at the latest day), x labels (dates, tiny), footer "↗ Total **2** businesses".
  - **Call Volume** / "Last 30 days" — same style in blue, footer "↗ Total **7** calls".
  - **Plan Distribution** / "Subscriptions by plan tier" — horizontal bars with label left + count right: "Pro … 1" (red bar), "Free … 1" (grey bar).
  - **Top 5 Businesses** / "By appointment count" — "CarFix … 7" (red bar).
  - **Call Sentiment** / "Overall breakdown across all conversations" — three tiles: "0" Positive (green text, green-tinted tile), "0" Neutral (grey), "0" Negative (red, red-tinted).

### 10l. Appeals
- "Appeals" / "Account suspension appeal inbox"; right search "Search by email...".
- Filter pills (funnel icon): **Pending** (active, amber-tinted), All, Approved, Denied, Info Requested.
- Empty state: chat-bubble icon + "No pending appeals — inbox clear." (Suspended users can submit an appeal from the suspended page → appears here; admin can approve / deny / request info.)

### 10m. System (`/admin/system`) — "System Settings"
- Subtitle "Runtime environment, services, and admin configuration".
- **Environment Info** card: "Node.js Version" → blue mono pill "v22.20.0"; "Environment Mode" → amber pill "DEVELOPMENT".
- **Services Status** card (rows with name + grey mono sub-label + right green "✓ Configured"): "Stripe Payments" / "STRIPE_SECRET_KEY environment variable"; "Supabase Database" / "NEXT_PUBLIC_SUPABASE_URL environment variable"; "Admin Auth" / "ADMIN_EMAILS environment variable".
- **Admin Email Management** card: "To add or remove admins, update the `ADMIN_EMAILS` variable in your `.env.local` file (comma-separated)." (env var names shown as red/grey code chips); list row shield icon + "theblockchaincoders@gmail.com" + right red micro badge "SUPER ADMIN".
- **Actions** card (red lightning icon) at bottom — contents cut off (a red button partly visible).
- No plan-pricing editor was visible in the sampled System frames (plans appear only read-only via Subscriptions/Analytics).

## 11. Back to home / CarFix tenant (1:03:20 – 1:04:30)

- From `/admin/dashboard` the presenter edits the address bar → `/` landing page (hero text animation cycles "answers every…" / "books appointm…"; orbit icons Any Industry, Calls, Storefront, Services, Analytics, Instant; chips "Answered in <2s / GPT-4o Realtime Voice", "Lead Qualified / Budget $500k · 3 beds", "Appointment Confirmed", "Answering questions..."). Pill "● POWERED BY GPT-4O REALTIME VOICE"; CTAs "Start Free — No Card Needed →" / "▷ Watch Demo"; avatars SM JL MR DC + ★★★★★ "Built for clinics, salons, dealers, agencies & more"; "🔒 SOC 2 Type II".
- Then CarFix dashboard Overview (filled state): "Good afternoon" / "CarFix" + red pill "● 2 AGENTS LIVE"; stats 5 Catalog Items, 7 Total Conversations, 7 Bookings, 100% Conversion Rate, 0:00 Avg. Call Duration; Conversation Trend spikes on Oct 5; Today's Activity: Today's Calls 7, This Week 7, Callbacks Requested 0, Active Agents 2, Available Items 4.
- Website Builder (CarFix, Serenity template, live at /sites/carfix): AI AGENT switched "Alex – Business Assistant" → "Rex – Sales Coordinator" → Save; live site widget header now "CarFix / ● Rex – Sales Coordinator"; pressing the mic shows status "● Connecting" (start of next demo — voice call).

## Connections

- **New account defaults**: industry "Other Business" → sidebar labels Appointments/Clients; Business Name prefilled from user name; website slug auto from business name ("health-care"); Business Hours default 7 days.
- **Industry (Settings)** drives: sidebar terminology (Healthcare → Patients), AI Agent template filter (Clara Healthcare + generic Alex), Service Catalog templates (17 medical across 9 specialties), FAQ templates (17 across 8 medical topics).
- **Stripe keys (Settings)**: "Not connected — clients can only pay cash" until keys saved → enables online appointment payments for that tenant.
- **Plan limits**: Free = 1 agent → after activating Clara the AI Agents page shows the amber "Agent limit reached (1/1)" banner.
- **Website Builder** is a separate $29/month subscription (paid via the platform Stripe, modal "Website Builder · Monthly subscription"); design is free, Publish requires payment; on success the site is live at `/sites/{slug}`. Plan stays Free (website subscription is independent of Free/Pro/Business).
- **Website AI AGENT select** decides which agent (and therefore which services) the public site's widget uses (Clara for Health Care; Alex → Rex for CarFix).
- **Client Portal ↔ Agent Dashboard**: same email can have both; portal shows the client's appointments across businesses.
- **Support tickets**: clients create tickets in the Client Portal (Support) → appear in the tenant's `/dashboard/support` → owner replies (staff bubble) + changes status (Open / In Progress / Resolved / Closed) → client gets email "Re: {ticket subject} — {Business}" ("Support Reply … The support team has replied to your…"); Closed tickets block replies.
- **Admin access**: emails listed in env `ADMIN_EMAILS` can open `/admin` (`/admin/login`, `/admin/dashboard`, `/admin/users`, `/admin/businesses`, `/admin/subscriptions`, `/admin/payments`, `/admin/agents`, `/admin/calls`, `/admin/appointments`, `/admin/catalog`, `/admin/analytics`, `/admin/appeals`, `/admin/system`). The same person is also a tenant (CarFix).
- **Admin data** aggregates across tenants: users (role AGENT/CLIENT, status), businesses (plan, status, deactivate), subscriptions (MRR), agents, calls, appointments (payment status, revenue collected $620 = $600 cash + $20 deposit), catalog items (marketplace/featured flags).
- **Suspension** (Users › detail): reason (internal) + message to user + optional email → user banned, business/agents/catalog/widgets disabled, redirect to suspended page → user can file an **Appeal** → admin Appeals inbox (Pending/Approved/Denied/Info Requested). "Deactivate Business" on business detail is the business-level equivalent.

## Open questions / unreadable

- Admin **Payments** page was never opened in the sampled frames (sidebar item only).
- Exact toast text after Business Profile save for the new account not captured (04 says "Business profile saved").
- No toast/confirmation captured right after the $29 website payment; the modal simply closed and the toolbar switched to "Live at /sites/health-care".
- Admin dashboard: a "live website subscriptions" list was mentioned in the brief but was not visible in sampled frames (only Recent Businesses / Recent Subscriptions). Website subscriptions are not listed in admin Subscriptions either (only plan rows) — unclear where admin sees them.
- System › "Actions" card content cut off (one red button, label unreadable).
- Admin Users suspension: presenter only opened the form (Cancel); result screens (suspended page, suspension email) not shown here.
- Ticket attachment bubble filename is tiny (looks like "1.jpg").
- Health Care phone saved as "09748626244" in admin vs typed "08748626244" in one frame — likely typo correction; use either.
- Analytics bar chart x-axis date labels too small to read.
