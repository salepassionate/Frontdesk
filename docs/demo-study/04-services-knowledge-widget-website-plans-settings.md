# Segment 04 — Services, Knowledge, Widget, Website builder, Subscription, Notifications, Support, Settings (30:00 – 42:05)

Source: https://www.youtube.com/watch?v=f61j4ExLAPs — frames drawn onto a canvas overlay (full frame ≈ 0.46x, quadrant views ≈ 0.93x of native 1728x1080).
Naming follows segments 01–03. Dashboard shell (sidebar, top bar, dark theme, red accent) identical to segment 02 §2a/§2b. Tenant "CarFix", plan pill "FREE" until the upgrade at ~38:xx.

Sidebar (for reference, this range): OPERATIONS — Overview, Analytics, Catalog, Storefront, Orders, Call Log, Leads, Test Drives, Schedule, Customers; TOOLS — AI Agents, Services, Knowledge, Widget, Website; bottom: Sign Out.

## 1. Services `/dashboard/services` (30:00 – 31:33)

- 30:00 still on AI Agents (banner "Agent limit reached (1/1) on Free plan" + "Upgrade Plan"). Clicks "Services" in sidebar.
- 30:04 loading skeleton: 4 small placeholder cards in a row + one big placeholder card (generic dashboard skeleton).
- Top bar: icon tile + "Services" / "Your service catalog".

### 1a. "Services" card (tenant's active services)
- Header: red icon tile (clipboard-list icon) + "Services" (bold) / "N services in your catalog" (grey; 2 → 4 → 3 → 6 as presenter edits). Right: "+ Custom Service" (solid dark-red gradient button, white text).
- One row per service (full width, rows separated by subtle dividers, row hover = faint border highlight):
  - far-left drag handle (6-dot grip, grey) → list is re-orderable;
  - icon tile (clipboard icon, dark tile);
  - title (white semibold), meta line "60 min · $20.00" (grey; price formatting depends on price type: "45 min · Starting at $49.00", "60 min · Call for Price", "90 min · $0.00"), description 1-line truncated with ellipsis (dim grey);
  - right: pencil (edit, grey) and trash (delete, red) icon buttons.
- Initial rows (30:12): "New Vehicle Test Drive" 60 min · $20.00 · "Scheduled test drive of a new model with a product specialist to experience all features first-hand."; "Oil Change & Multi-Point Inspection" 45 min · Starting at $49.00 · "Full synthetic or conventional oil change with 27-point vehicle inspection and tire rotation."
- Delete (30:30): clicking trash on "New Vehicle Inventory Tour" removes it immediately (no confirm dialog seen); count 4 → 3.

### 1b. "Service Catalog" card (industry-suggested templates, collapsible)
- Header: icon tile (sparkles, red) + "Service Catalog" / "15 services across 7 specialties — click to add"; right: chevron (collapse/expand). When ≥1 template selected, a "Add N Selected" solid red button (spinner while saving) appears left of chevron, and a "Clear selection" ghost link appears at right of the search row.
- Search input: "Search services..." (magnifier).
- Specialty filter pills (active = solid red, white text; inactive = dark pill, grey text; each with "· count"): "All Specialties · 15", "New Vehicles · 3", "Used Vehicles · 2", "Finance & Trade-In · 3", "Service & Maintenance · 3", "Electric & Hybrid · 2", "Accessories & Upgrades · 1", "Fleet & Business · 1" (wraps to 2nd line).
- Grouped by specialty: group header = red clipboard icon + group name (white semibold) + small red count; right "Select all" (grey) → "Deselect all" (red-tinted pill) when all selected.
- Template cards (3 per row, dark, rounded, thin border): title (white semibold), 2-line description (grey), bottom: price (red, e.g. "$0.00", "Call for Price", "Starting at $49.00") left and duration pill (dim red "60 min") right. Top-right circular check icon. States:
  - already in tenant catalog: outlined check-circle + footer "✓ Added to your catalog" (red, small);
  - selected (pending add): card red border + red-tinted bg, solid red filled check-circle;
  - normal: no icon / faint circle.
- Full 15 templates (automotive industry):
  - New Vehicles: New Vehicle Test Drive (60 min); New Vehicle Delivery Appointment ("Final purchase and delivery appointment to complete paperwork, review features, and drive home in your new vehicle.", 90 min); New Vehicle Inventory Tour ("Guided tour of all current new inventory with a product specialist to compare trims, colors, and packages.", 45 min).
  - Used Vehicles: Used Vehicle Test Drive ("Guided test drive of a pre-owned vehicle with full inspection walkthrough and vehicle history review."); Certified Pre-Owned Walkthrough ("Detailed walkthrough of a CPO vehicle including inspection report, warranty details, and remaining coverage.", 45 min).
  - Finance & Trade-In: Finance & Trade-In Consultation ("One-on-one session with a finance advisor to review financing options, trade-in value, and deal structure."); Trade-In Appraisal ("Free market appraisal of your current vehicle to determine trade-in value toward a new or used purchase."); Lease vs Buy Consultation ("Side-by-side comparison of leasing vs purchasing to determine the best financial option for your situation.").
  - Service & Maintenance: Vehicle Service Appointment ("Scheduled maintenance or repair appointment with certified technicians.", Call for Price, 60 min); Oil Change & Multi-Point Inspection (Starting at $49.00, 45 min); Recall & Warranty Repair ("Appointment to complete open safety recalls or warranty-covered repairs at no cost to the owner.", $0.00, 60 min).
  - Electric & Hybrid: EV Consultation ("Specialist session covering EV models, range, charging options, incentives, and ownership experience."); EV Charging Setup Consultation ("Guidance on home charging equipment options, installation requirements, and available utility rebates.").
  - Accessories & Upgrades: Accessories & Customization Consultation ("One-on-one session to select accessories, protection packages, and aftermarket upgrades for your vehicle.", $0.00, 30 min).
  - Fleet & Business: Fleet Sales Consultation ("Dedicated fleet manager consultation for businesses needing multiple vehicles, fleet pricing, and financing.", Call for Price, 60 min).
- Flow (30:16–30:24): click two New Vehicles cards (Delivery Appointment + Inventory Tour) → "Add 2 Selected" → spinner → both appear in the Services list; toast later "2 services added" (bottom-right toast: dark card, green check-circle, close ×).
- Filtering by a pill (e.g. "Fleet & Business") shows only that group.

### 1c. Edit Service modal (30:38 – 30:47)
- Centered dark modal (~550px), thin gradient line on top edge (green→red), blurred/dimmed backdrop. Title "Edit Service", close × top-right.
- Fields: "Service Name *" (text, red asterisk) — "New Vehicle Delivery Appointment"; "Description" (textarea, 2 rows); row of two: "Duration (minutes)" (number, "90") and "Price Type" (native select; options exactly: Fixed Price / Price Range / Starting At / Call for Price); "Price ($)" (number input with spinner; focused = red border/glow); toggle switch (red when on) "Service is active".
- Footer right: "Cancel" (ghost) + "Save" (solid red). Result: toast "Service updated"; row meta now "90 min · $50.00".

### 1d. Add Custom Service modal (30:50 – 31:20)
- Same layout, title "Add Custom Service". Defaults: Service Name empty, Description placeholder "Brief description for the AI...", Duration "60", Price Type "Fixed Price", Price placeholder "120.00", "Service is active" on. Footer: "Cancel" + "Add Service" (solid red).
- Presenter enters name "Service.", description "The service will allow the customer to take their car home with their own materials, and I want to test it.", price 120 → Add Service → row "Service." 60 min · $120.00. Then reopens via pencil (modal title "Edit Service") to show Price Type dropdown (31:15).
- After adding catalog templates "Accessories & Customization Consultation" (30 min · $0.00) and "Fleet Sales Consultation" (60 min · Call for Price) via "Select all" per group → toast "2 services added"; list = 6 services.

## 2. Knowledge `/dashboard/faqs` (31:33 – 32:10)

- Sidebar label "Knowledge"; hover URL `localhost:3000/dashboard/faqs`. Top bar: lightbulb icon tile + "Knowledge Base" / "Train your AI with Q&A pairs".
- Same two-card pattern as Services.

### 2a. "Knowledge Base" card (tenant FAQs)
- Header: red icon tile + "Knowledge Base" / "6 Q&A pairs training your AI" (6 → 8 → 7). Right: "+ Custom FAQ" (solid dark-red button).
- Row per FAQ: small red circle-question icon, question text (white), category badge (dim red tinted pill, e.g. "Test Drives", "Financing", "Service", "Electric Vehicles"); right: pencil (edit), red trash (delete), chevron (expand/collapse).
- Expanded row shows the answer paragraph under the question (grey, full width), chevron flips up. E.g. "Do you have a service department?" → "Yes, our certified service department handles everything from routine maintenance and oil changes to major repairs and warranty work. We use genuine manufacturer parts and our technicians are factory trained and certified."
- Delete: immediate, toast "FAQ deleted". Edit save: toast "FAQ updated". Add from template: toast "FAQ added".

### 2b. Edit FAQ modal (31:55)
- Same modal style (gradient top line). Title "Edit FAQ", ×. Fields: "Question *" (text), "Answer *" (textarea ~4 rows), "Category (optional)" (text, e.g. "Service"). Footer: "Cancel" + "Save" (red). "Custom FAQ" opens the same form empty (title presumably "Add Custom FAQ"; not opened on screen in this recording).

### 2c. "FAQ Templates" card (industry-suggested, collapsible)
- Header: sparkles icon tile + "FAQ Templates" / "17 pre-written Q&As across 8 topics — add in one click"; chevron right.
- Search "Search questions...".
- Topic pills: "All Topics · 17", "Test Drives · 3", "Financing · 3", "Trade-In · 2", "Inventory · 2", "Service · 2", "Warranty · 1", "Electric Vehicles · 2", "Purchasing · 2" (active = solid red; previously-clicked pill shows red-tinted outline).
- Grouped list by topic: group header (red icon + topic + small red count, "Select all" right). Each template row: check-circle icon + question (white) and — if already added — sub-label "✓ In your knowledge base" (red, tiny); right "Preview" (ghost button) and, if not added, "+ Add" (small solid red button).
- Templates seen: Test Drives — "How do I schedule a test drive?", "What do I need to bring for a test drive?", "Can I take an extended test drive or overnight test drive?"; Financing — "Do you offer financing?", "What credit score do I need to get approved?", "What is the difference between leasing and buying?"; Trade-In — "Can I trade in my current vehicle?", 2nd question cut off ("Do/Will you …offer … trade-in … before I commit?"-ish); Service — "Do you have a service department?"; Electric Vehicles — "Do you offer electric vehicles and what incentives are available?".
- Flow: Service pill → "+ Add" on "Do you have a service department?" → FAQ appears in KB list with "Service" badge; same for EV question (badge "Electric Vehicles"); presenter then deletes EV FAQ, edits the service FAQ and expands it.

## 3. Widget `/dashboard/widget` (32:10 – 33:06)

- Hover URL `localhost:3000/dashboard/widget`. Top bar: code/bolt icon tile + "Widget" / "Embed the AI on your website". Loading skeleton first (card with placeholder rows).

### 3a. "Embedded Widgets" card
- Header: icon tile (code icon `</>`) + "Embedded Widgets" / "Deploy your AI voice widget on any website". Right "+ New Widget" (solid red).
- Widget item: coloured dot (widget colour, red) + name "Rex – Sales Coordinator Widget" (white bold) + "Active" badge (green-tinted pill, green text). Meta line: "bottom-right" · red mic icon + agent name "Rex – Sales Coordinator" (red) · "0 interactions · 0 impressions" (grey). Right icon buttons: eye (Preview, red-tinted square), pencil (Edit), red trash (Delete).
- Code tabs (pill toggle, active = solid red): "<script>" · "React / JSX" · "Full HTML"; right "Copy" (red-tinted ghost, copy icon). Code block (monospace, dim greenish/grey on dark, whole block selectable):
  - `<script>` tab: comment `<!-- CallFlow AI Voice Widget -->` then `<script src="http://localhost:3000/api/widget-script" data-business-id="<uuid>" data-position="bottom-right" data-color="#991b1b" data-agent-id="<uuid>"></script>` (each attribute on its own line).
  - React / JSX tab: `import { useEffect } from 'react';` `export default function CallFlowWidget() { useEffect(() => { const script = document.createElement('script'); script.src = '…/api/widget-script'; script.setAttribute('data-business-id', …); …('data-position','bottom-right'); …('data-color','#991b1b'); …('data-agent-id', …); document.body.appendChild(script); return () => { document.body.removeChild(script); delete (window as any).CallFlow; delete (window as any).__callFlowLoaded; }; }, []); return null; }`.
  - Full HTML tab: `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head><body> <!-- your page content here --> <!-- CallFlow AI Voice Widget --> <script …same attrs…></script></body></html>`.
- Globals implied by the script: `window.CallFlow`, `window.__callFlowLoaded` (guard against double load).

### 3b. Widget Preview modal (eye icon, 32:29)
- Small modal (~430px) with gradient top line, title "Widget Preview", ×. Body: a mock browser area (darker rectangle) with centered text "Your website here" and the round floating call button (red circle, white phone icon) in the bottom-right corner (position follows widget setting). Below: widget name (bold), "bottom-right · #991b1b" (grey), greeting in italics in quotes.

### 3c. Edit Widget / Create Widget modal (32:33 – 32:50)
- Title "Edit Widget" (or "Create Widget" from "+ New Widget"), ×, gradient top line.
- "Live Preview" box at top: mini mock page with floating phone button + text "Live Preview" / "Updates as you change colour and position" + colour dot + hex "#991b1b".
- Fields:
  1. "Widget Name *" — "Rex – Sales Coordinator Widget" (create default "Main Widget").
  2. "AI Agent" — native select; options "Default (first active agent)", "Rex – Sales Coordinator" (one per agent).
  3. Row: "Position" select — "Bottom Right" (other options not opened; presumably Bottom Left etc.); "Primary Color" — colour swatch square + hex text input "#991b1b", below 8 preset swatch circles: dark red (selected ring), purple, blue, teal, green, orange/amber, pink, navy, grey.
  4. "Greeting Message" — text input; edit shows "Hi there! 👋 Great to hear from you! What can I help you with?", create placeholder "Hi! How can I help you today?".
  5. "Widget Theme" — two segmented buttons "☾ Dark" (active = solid red) and "☀ Light".
  6. Toggle "Widget is active" (red when on).
- Footer: "Cancel" + "Save Changes" (edit) / "Create Widget" (create). Save → toast "Widget updated".
- Presenter opened Create Widget (32:52) and cancelled.

### 3d. "Widget Templates" card
- Header: sparkles tile + "Widget Templates" / "One click to create a pre-configured widget for each of your AI agents"; right small red-tinted pill "1 agent available".
- One card per agent: top area (dark-red gradient) with agent icon tile + agent name "Rex – Sales Coordinator" + "🎙 Echo · Friendly" (red), mini browser-mock with floating red phone button at right. Below: "● Teal · Bottom-right · 2 services" (colour name label + position + services count), "GREETING" micro-label with italic quoted greeting, chips "● Active agent" and "high interruption" (red-tinted), footer button state "✓ Widget already created" (disabled, red text) — otherwise presumably "Create Widget".

## 4. Website Builder `/dashboard/website` (33:07 – 35:37)

- Hover URL `localhost:3000/dashboard/website`. Top bar: globe icon tile + "Website Builder" / "Build your business website". Loading skeleton first.
- In this recording the site is ALREADY published (no $29/mo paywall/subscription screen was shown in this range — the presenter may only mention it verbally; see Open questions).
- Layout = full-height split editor inside the dashboard content area:
  - **Toolbar row** (top, full width): red globe tile + "Website Builder" (bold) + status "● Live at /sites/carfix" (red dot + red small text). Right buttons: "👁 Preview" (white/light pill, dark text — toggles to "✎ Edit" when in preview mode), "💾 Save" (red-tinted ghost; shows "Saved!" briefly after save), "Unpublish" (red-tinted, eye-off icon), "↗ View Live" (green-tinted ghost, external-link icon; opens `/sites/{slug}` in new tab).
  - **Left panel** (~330px of 1728, dark, scrollable) — editor controls.
  - **Right**: live preview (caption strip "Preview · **Pulse** template" / "Preview · **Serenity** template"), renders the actual site at reduced width and scrolls independently.
- **Preview mode** (33:38): left panel hidden, preview full-width; "Preview" button becomes "Edit".

### 4a. Left panel — DESIGN
- "DESIGN" section label (uppercase micro).
- "TEMPLATE": 3 cards in a row, each with a colour thumbnail bar + name + 3-word descriptor:
  - "Clarity" — "Clean · Minimal · White" (white thumbnail)
  - "Pulse" — "Bold · Dark · Modern" (black thumbnail) — initially selected (red border, red name)
  - "Serenity" — "Warm · Soft · Elegant" (cream thumbnail) — presenter switches to it (33:36) and keeps it.
- "PRIMARY COLOR" swatch + hex "#991b1b"; "SECONDARY COLOR" swatch + "#dc2626" (each = colour square + hex text input, side by side).
- "FONT" select — "Inter (Sans)" (other options not shown).
- "SITE URL" — prefix "/sites/" + editable slug input "carfix"; right status "✓ Available" (green; input gets green border when available). Slug must be unique.
- "AI AGENT" select — options "No agent", "Rex – Sales Coordinator" (agent used by the site's voice assistant/booking).

### 4b. Left panel — CONTENT (accordion; each row = title + chevron; one or more can be open)
1. **Branding**: "LOGO · 1:1 recommended" upload drop zone (shows spinner "Uploading..." then image thumbnail with replace ⟳ and remove × mini buttons; empty state "Click or drag to upload" / "PNG, JPG, WebP · max 5 MB"); "SITE TITLE" input (placeholder "Your Business Name"); "SITE DESCRIPTION" textarea (placeholder "A short tagline shown in search engines and browser tabs."). Uploaded logo (tyre photo) immediately replaces the heart logo in the preview header + footer.
2. **Hero Section**: "HEADLINE" ("Expert Service, Exceptional Results"); "SUBHEADLINE" textarea ("We help clients get the best experience with expert guidance and personalized service from our dedicated team — available 24/7 via AI."); "HERO IMAGE · 4:3 recommended" upload (presenter uploads an engine-bay photo → appears in hero right card); row "CTA PRIMARY" ("Book an Appointment") + "CTA SECONDARY" ("Call Now"); row "YEARS EXP." ("10") + "CLIENTS SERVED" ("2500"); "SATISFACTION %" ("98").
3. **About Section**: "MISSION" textarea ("We believe every client deserves personalized, expert service. Our team combines years of expertise with modern…"); "STORY (OPTIONAL)" textarea (empty); "ABOUT PHOTO · 4:3 recommended" upload; "TRUST BADGES (ONE PER LINE)" textarea: "Licensed Professionals / Accepting New Clients / Virtual Consultations Available / Free Initial Assessment".
4. **Services**: repeatable cards "Service 1/2/3…" (red label + red trash icon): "ICON" (emoji input, e.g. 📋, ⭐, 🏆) + "NAME" in a row; "DESCRIPTION" textarea; "DURATION" ("60 min") + "PRICE" ("Free", "From $150"). Defaults: Initial Consultation (60 min, Free, "A comprehensive consultation to understand your needs, goals, and timeline before we get started."), Core Service (90 min, From $150, "Our primary offering — delivered with precision, care, and attention to detail to meet your specific requirements."), Premium Package ("Complete end-to-end service with priority scheduling, detailed reporting, and dedicated support."). Presumably "+ Add Service" at bottom.
5. **Team Members**: cards "Member 1/2/3" (+trash): "NAME", "ROLE / TITLE", "BIO" textarea, "PHOTO · 1:1 recommended" upload. Defaults: Sarah Johnson — Managing Director — "Over 15 years of industry experience delivering exceptional results for clients across all sectors."; Michael Chen — Senior Specialist — "Expert practitioner with a track record of outstanding client satisfaction and measurable outcomes."; Emily Rodriguez — Client Success Lead — "Dedicated to helping clients navigate every step of the process with confidence and clarity."
6. **Testimonials**: cards "Review 1/2/3" (+trash): "CLIENT NAME", "QUOTE" textarea, "CLIENT TYPE", "RATING" (5 star toggle buttons, gold). Defaults: Sarah M. / New Client / "Absolutely exceptional service. The team was professional, warm, and thorough. Highly recommend!"; James T. / Returning Client / "The AI assistant helped me book an appointment at midnight. By morning it was confirmed. Amazing!"; Linda K. / Long-term Client / "Best service I have experienced. They exceeded every expectation. Will definitely return!". Footer link "+ Add Testimonial" (red).
7. **Partners & Lenders**: list of text inputs each with red trash: "Core Services", "Premium Packages", "Consultations", "Follow-up Care", "Group Bookings", "Corporate Plans"; link "+ Add Partner/Item" (red, label partially hidden by cursor: "+ Add …nce"?).
8. **FAQ**: cards "Q1…Q4" (+trash): "QUESTION" input, "ANSWER" textarea. Defaults: "How do I book an appointment?"; "Do you offer same-day appointments?" (answer "…same-day appointments based on availability. Call us first to check…"); "What areas do you serve?" ("We serve clients across the metropolitan area and surrounding regions. Contact us to confirm your location…"); "Do you offer virtual consultations?" ("Yes! We offer virtual video consultations. Perfect for initial screenings or clients who cannot…"). Link "+ Add FAQ".
9. **Contact Info**: "PHONE" ("(555) 123-4567"), "EMAIL" ("hello@yourbusiness.com"), "ADDRESS" textarea ("123 Business Avenue, Suite 100, Your City, ST 12345"), "HOURS" ("Mon–Fri 9am–6pm · Sat 10am–4pm"), "GOOGLE MAPS" input (placeholder "e.g. 22.5452, 88.3217 or paste any Google…") + red helper "Tip: paste GPS coordinates for the most accurate pin location".
10. **Footer**: (not expanded on screen; footer preview shows logo + "CarFix", tagline "Your trusted partner for exceptional service.", links Services/About/Contact, "© 2026 Your Business · All rights reserved").

### 4c. Template previews
- **Pulse** (dark): nav bar dark-navy gradient — red square logo (pulse icon) + "CarFix", links Services · About · Team · Testimonials · Contact, red pill "📞 Call Now". Hero: dark maroon/black bg; pill badge "● NOW ACCEPTING CLIENTS"; huge white headline "Expert Service, Exceptional Results" (4 lines); grey subheadline; buttons "Book an Appointment →" (solid red) + "📞 Call Now" (outlined dark); stats row "10+ Years Experience · 3k+ Clients Served · 98% Satisfaction"; right side a tall rounded image card (placeholder heart icon + "Upload hero image") with floating chips "AI Voice Assistant / ● 24/7 Available" (top-right) and "Quick Booking / Same day available" (bottom-left, red calendar icon).
- **Serenity** (light cream): nav white — red circle logo (heart) + "CarFix", links Services · About · Team · Reviews · Contact, dark-red pill "📞 (555) 123-4567". Hero: pill "★ Trusted by thousands of clients"; big dark headline; buttons "Book Test Drive →" (dark red, industry-specific label) + "View Services" (outlined); stats "10+ Years Experience · 3k+ Happy Clients · 98% Satisfaction"; right: rounded image card + stacked side cards "AI Voice Assistant / 24/7 instant booking & guidance", red card "A+ / Accreditation Rating", "★★★★★ 'Best care I've ever received'".
  - Sections (top→bottom): "WHAT WE OFFER / Our Specialties / Comprehensive services delivered with warmth and precision by our dedicated team." (service cards: emoji tile, name, description, footer "60 min" left + price right in red, e.g. "Free", "From $150"); About (with a floating "3k+ Clients served" chip); "OUR TEAM / Meet Our Team / Our agents bring warmth, expertise, and dedication to every transaction." (3 cards: pink top half with initial circle S/M/E, red role label, name bold, bio); "CLIENT STORIES / Words from Our Clients" (3 testimonial cards: 5 gold stars, italic quote, initial avatar + name + client type); "OUR PARTNERS & LENDERS" (row of white pills with ✓: Core Services, Premium Packages, Consultations, Follow-up Care, Group Bookings, Corporate Plans); FAQ accordion (4 rows with chevron circles); "GET IN TOUCH / We'd Love to Hear from You / Reach out to schedule a visit or ask us anything — our friendly team is always here." with contact cards (icon tile + label PHONE/EMAIL/ADDRESS/HOURS + value) and button "📅 Schedule a Test Drive" (dark red, full width) on left; map card on right (empty state pin icon + "Add Google Maps embed URL in contact settings"); dark-brown footer (logo, name, italic tagline centered, links right, copyright line).
- Flow: change template → Save ("Saved!") → "View Live" → new browser tab `localhost:3000/sites/carfix` (tab title "Expert Service, Exceptional R…").

## 5. Live tenant site `/sites/carfix` + widget booking wizard (35:37 – 37:10)

- Public site = Serenity template exactly as previewed, with uploaded logo (round tyre image) in nav and footer, hero image (engine bay) in the right card. Browser tab title = hero headline ("Expert Service, Exceptional Results").
- The embedded voice widget (dark variant, same as segment 01 §1a) is present (floating button bottom-right). Panel: header mic tile + "CarFix" + "● Rex – Sales Coordinator" (red), × close; tabs "📞 Call AI" / "📅 Book"; Call AI idle = "Conversation will appear here", greeting, red mic "Tap to start", footer "☆ Powered by CallFlow AI".
- **Book tab wizard** (fills the gap noted in segment 01): 4 step dots at top-left (completed/current = red, upcoming = grey):
  1. "Select a Service" — list of service cards (dark rounded, name bold + "60 min · $20.00" grey): "New Vehicle Test Drive" (60 min · $20.00), "Oil Change & Multi-Point Inspection" (45 min · From $49.00). Only services assigned to the site's agent (Rex has 2 services) are listed. Click selects (red border), then "Next" (red, bottom-right).
  2. "Pick a Date" — month calendar "October 2026" with ‹ › arrows; weekday header SU MO TU WE TH FR SA; past days (1–4) and closed days (Sundays) dimmed/disabled; hovered/selected date highlighted. Buttons Back / Next.
  3. "Pick a Time" + subtitle date "Wed, Oct 7" — first "Loading slots..." (centered grey), then a 3-column grid of time-slot buttons (dark outlined): 9:00 AM, 9:30 AM, 10:00 AM, 10:30 AM, 11:00 AM, 11:30 AM, 12:00 PM, 12:30 PM, 1:00 PM, 1:30 PM, 2:00 PM, 2:30 PM, 3:00 PM, 3:30 PM, 4:00 PM … (30-min increments, scrollable). Selected slot = solid red. "Next" is dim/disabled until a slot is chosen. Buttons "Back" (dark outlined) / "Next" (red).
  4. "Your Details" — summary chips: "New Vehicle Test Drive" and "Wed, Oct 7 · 12:30 PM – 1:30 PM (60 mins)"; fields: "FULL NAME" ("User One"), row "EMAIL *" (placeholder "jane@example.com") + "PHONE" (placeholder "(555) 000-0000"), "BUDGET RANGE" (placeholder "e.g. $200–$500 (optional)"; entered 5000), "NOTES" textarea (placeholder "Any additional information..."). Buttons "Back" + "Book Test Drive" (red; label uses industry term) → "Booking..." spinner state.
  - Success view: chips remain at top; centered red check-circle, "Test Drive Booked!" (white bold), "Your test drive is scheduled for" (grey), "Wed, Oct 7 at 12:30 PM – 1:30 PM (60 mins)" (white), "Check your email for confirmation details." (dim).
- **Emails** (Gmail; sender display "onboarding", address `onboarding@resend.dev` → app sends via Resend):
  - Customer: subject "Test Drive Confirmed — CarFix". Body: dark-red→black gradient header "✓ Test Drive Confirmed" + "CarFix"; "Hi **User One**,"; "Your test drive has been successfully booked. Here are your details:"; pink detail card with uppercase red labels: "DATE & TIME" — "Wednesday, October 7, 2026 at 12:30 PM GMT+5:30"; "ITEM / SERVICE" — "New Vehicle Test Drive"; "BUDGET RANGE" — "5000"; "LOCATION" — "Marine Engineer Office, Kolkata, West Bengal" (business address from Settings); "CONTACT" — "1234567898 · theblockchaincoders@gmail.com" (business phone/email).
  - Business owner: subject "New Test Drive — User One on Oct 7, 2026", preview "📅 New Test Drive Booked CarFix A new test drive has been…".
  - Other inbox subjects seen (from earlier segments, all from "onboarding"): "[CallFlow AI] Test Drive completed — CarFix" (preview "Test Drive Update CarFix — CallFlow AI Client CarFix 123456789…"), "Test Drive Completed — CarFix" ("★ Test Drive Completed CarFix Hi CarFix, Thank you for meeting with us! …"), "Order Update — Completed: Car Battery" ("Order Update CarFix Hi CarFix, Your order for Car Battery has been…").

## 6. Plan & Billing `/dashboard/subscription` (37:15 – 38:30)

- Sidebar gains/reveals an **ACCOUNT** group below TOOLS: "Plan" (sparkles icon; hover URL `localhost:3000/dashboard/subscription`), "Notifications" (bell icon, red count badge), "Support" (headset icon), "Settings" (gear icon). Top-bar bell shows red badge "9".
- Top bar: sparkles tile + "Plan & Billing" / "Manage your subscription".
- Page header: sparkle tile + "Subscription & Plans" / "Manage your plan and usage"; right "⟳ Refresh" (red-tinted ghost).
- **Current plan card**: shield icon tile + "Free Plan" + "Active" badge (grey pill) / "Free forever"; right "✦ Upgrade" (solid dark red). Usage row (2 columns): "🤖 AI Agents" … "1 / 1" with full red progress bar and sub-line "Agent limit reached · Upgrade" (red, "Upgrade" underlined link); "📅 Bookings" … "4 / 5" with orange bar (~80%).
- "ALL PLANS" label + 3 plan cards:
  - **Free** — shield icon; price "Free" (grey); features (check-circle icons): "1 AI agent", "5 bookings total", "Basic voice widget", "Email support". Badge "Current" (grey pill top-right); card outlined (light border) when current. No button.
  - **Pro** — lightning icon (red); "$49/mo" (red); "10 AI agents", "Up to 99 bookings", "All voice features", "Priority support", "Website builder"; button "Upgrade" (solid dark red, full width).
  - **Business** — building icon (purple); "$199/mo" (purple); "Unlimited AI agents", "Unlimited bookings", "All Pro features", "Dedicated support", "Custom integrations"; button "Upgrade" (solid purple).
- Warning banner (amber-tinted card): "ⓘ Approaching limits" / "You're using most of your Free plan allowance. Upgrade to avoid interruptions." / "💳 View upgrade options" (amber link).
- **Upgrade Your Plan modal** (click Pro "Upgrade", 37:56):
  - Header (green→dark gradient strip): sparkle tile + "Upgrade Your Plan" / "Unlock more agents and bookings"; round × button.
  - Step 1 — plan picker list (stacked selectable rows): "Free" + "Current" red pill + chips "1 AI agent · 5 bookings total · Basic voice widget · Email support", price "Free"; "Pro" (selected: red border/tint) chips "10 AI agents · Up to 99 bookings · All voice features · Priority support · Website builder", "$49 /month"; "Business" chips "Unlimited AI agents · Unlimited bookings · All Pro features · Dedicated support · Custom integrations", "$199 /month". CTA "💳 Upgrade to Pro — $49/mo" (red gradient, full width).
  - Step 2 — payment: line "🔴 Payments secured by Stripe · SSL encrypted" (dim); "BILLING DETAILS": "Full name *", "Address line 1 *", row "City *" + "Postal code", country select ("United States" default); then Stripe Payment Element (card): "Card number" (with VISA brand icon), row "Expiration (MM/YY)" + "Security code" (CVC icon), "Country" select (native long list; India chosen). CTA "💳 Pay $49/mo" (red gradient) → "⟳ Processing..."; link "← Back to plans".
  - Test data used: name "Daulat Hussain", address "Marine Engineer Office", city "Kolkata", postal "700023", card 4242 4242 4242 4242, 04/29, CVC 123.
- **After success** (38:25; cut, no toast captured): plan pill in sidebar business card changes "FREE" → "PRO"; current plan card "Pro Plan" + red "Active" badge / "$49/month · Renews 11/4/2026"; usage "AI Agents 1 / 10", "Bookings 4 / 99" (short bars); Pro card now outlined red with red "Current" badge and no button; Free card loses badge/button; Business keeps "Upgrade"; warning banner disappears.

## 7. After upgrade — second agent, service scoping, switching the website agent (38:30 – 39:45)

- AI Agents page (segment 03 §7–8 layout): the amber "Agent limit reached" banner is gone; header "Active AI Agents (1/10)". Presenter clicks "+ Activate Agent" on the **Alex** template card ("General Business Receptionist", tag "Any Business", chips "Appointment booking · General inquiry handling · Message taking · +2 more", "Best for: Any service business, General purpose reception", voice "Alloy · Professional").
- Result: header "Active AI Agents (2/10)"; new row "Alex – Business Assistant" + "Active" badge, meta "Voice: alloy · professional · medium interruption" + amber pill "No services assigned"; toast '"Alex – Business Assistant" activated — assign services in Edit'. Template card button → "Already Active".
- Edit (pencil) → Edit Agent step 2 "Assign Services" (as segment 03 §8b): "6 services available", "2 selected", list rows with check circle, name, description, duration pill, price ("$20.00", "Starting at $49.00", "$50.00", "$120.00"); presenter selects "New Vehicle Delivery Appointment" + "Service."; footer "2 services assigned" (red) + "← Back" + "Save Changes" (spinner while saving). Row meta then shows red pill "2 services".
- Plan page usage now "AI Agents 2 / 10".
- Website Builder → "AI AGENT" select changed from "Rex – Sales Coordinator" to "Alex – Business Assistant" → Save. Live site (reload) → widget header shows "● Alex – Business Assistant", and Book → "Select a Service" lists only Alex's services: "New Vehicle Delivery Appointment" (90 min · $50.00) and "Service." (60 min · $120.00). ⇒ widget/booking services are scoped to the agent bound to the website.
- Dashboard browser-tab title: "CallFlow AI - AI Voice Recept…".

## 8. Notifications `/dashboard/notifications` (39:50 – 40:15)

- Top bar: bell tile + "Notifications" / "Alerts, calls, and system updates". Sidebar item has red count badge "9"; top-bar bell badge "9".
- Header: red bell tile + "Notifications" + red pill "9 new" / "9 total · 9 unread". Right: "⟳ Refresh" (ghost) and "✓✓ Mark all read" (red-tinted). After marking: subline "9 total · 0 unread", "9 new" pill gone, right button becomes "🗑 Clear read"; toast "All notifications marked as read".
- Filter tabs (pills with counts): "All 9" (active, red tint), "Unread 9" (→ 0), "Appointments 5".
- Group label "TODAY" (uppercase grey) with count at far right ("9").
- Notification row (full-width card, dark, red-tinted border when unread): coloured icon tile left (type-coloured: red calendar = appointment, amber calendar = payment, blue bag = order, purple chat = inquiry, blue card = deposit), title (white bold) + type badge (tinted pill: "Appointment" red, "Payment Updated" amber, "New Order" blue, "Inquiry" purple, "New Booking" blue), description (grey); right: relative time ("3m ago", "12m ago", "18m ago", "1h ago") + red unread dot; trash icon appears on hover.
- Items seen (newest first): "New Test Drive Booked" — "User One booked New Vehicle Test Drive for Wed, Oct 7, 12:30 PM"; "New Test Drive Booked" — "User One booked Oil Change & Multi-Point Inspection for Tue, Oct 6, 11:00 AM"; "Payment Updated" — "Payment status changed to cash — $600.00 received"; "Test Drive Completed" — "CarFix's test drive is marked complete"; "New Order Received" — "CarFix purchased Car Battery for $400.00"; "New Test Drive Booked" — "User One booked Oil Change & Multi-Point Inspection for Tue, Oct 6, 9:30 AM"; "New Test Drive Booked" — "CarFix booked a test drive for Wed, Oct 14, 12:30 PM"; "New Catalog Inquiry" — 'CarFix asked about "Premium Car Engine Oil"'; "New Booking Deposit Received" — "CarFix paid a $20.00 deposit for Premium Car Engine Oil".

## 9. Support (route not seen; presumably `/dashboard/support`) (40:18 – 40:25)

- Top bar: chat tile + "Support" / "Help & contact options".
- Single large card: red chat icon tile + "Support Tickets" / "Client support requests — reply to help them". Two-pane layout: left list (~1/3) empty state (chat icon + "No support tickets yet"); right pane empty state (large chat icon + "Select a ticket" / "Choose a client request from the left"). (Tickets come from the tenant's clients via the Client Portal — not demonstrated here.)

## 10. Settings `/dashboard/settings` (40:27 – 42:05)

- Hover URL `localhost:3000/dashboard/settings`. Top bar: gear tile + "Settings" / "Business profile & configuration". Loading skeleton first.
- Page header: gear tile + "Business Settings" / "Manage your business profile and operating hours".
- **Client Portal banner** (green-tinted card, full width): green check-circle tile + "Client Portal Active" / "You have both Agent and Client accounts on this email."; right button "↗ Open Portal" (red-tinted) → hover URL `localhost:3000/portal/appointments` (client-side portal for the same email; this is the "client activation" — the owner's email also has a client account). Top bar also always shows a "Client Portal" pill button (blue-tinted, home icon).
- **Tabs** (pill group): "🏢 Business Profile" · "🕒 Business Hours" · "💳 Stripe Payments" (active = lighter pill, white text).

### 10a. Business Profile tab
- Card "Business Identity" (red building icon tile) / "Your business's name and contact information":
  - "Business Name *" — "CarFix"
  - row "Phone Number" — "1234567898" | "Email Address" — "theblockchaincoders@gmail.com"
  - "Website" — "https://www.theblockchaincoders.com/SourceCode"
  - "Industry" — custom select with emoji + label ("🚗 Auto Dealership"). Options (native list, each with emoji): Real Estate, Legal Services, Medical & Healthcare, Auto Dealership, Salon & Spa, Fitness & Wellness, Education & Tutoring, Home Services, Insurance, Hospitality & Travel, Retail & Shopping, Other Business (12 industries).
- Card "Business Location" (pin icon) / "Physical address shown to clients": "Street Address" ("Marine Engineer Office"); row "City" ("Kolkata") | "State" ("West Bengal") | "ZIP Code" ("123456").
- Card "Regional Settings" (globe icon) / "Timezone and currency used for bookings, availability, prices and payments": "Timezone" select ("Asia/Calcutta") | "Currency" select ("USD — US Dollar").
- Footer: "✓ Save Changes" (solid red) + grey note "Last saved automatically on profile load". Save → toast "Business profile saved".
- **Industry switch flow** (40:40 – 41:30): choose "Medical & Healthcare" → Save → the whole dashboard re-labels instantly: sidebar "Test Drives" → "Appointments", "Customers" → "Patients"; Customers page title "Patients" / "Patients profiles & activity", list header "Client Profiles" / "2 unique patients · click to expand appointment history" (stats TOTAL CLIENTS 2, PORTAL ACCOUNTS 1, TOTAL APPOINTMENTS 4, TOTAL REVENUE $0.00; rows CarFix (badge "Portal Account") 1 appointment/1 completed/— paid/last visit 10/14/2026; User One 3/0/—/10/7/2026; search "Search by name, email, phone or budget..."). Services → "Service Catalog" becomes medical: "17 services across 9 specialties — click to add"; pills "All Specialties · 17", "General Practice · 3", "Preventive Care · 3", "Telehealth · 1", "Mental Health · 2", "Physical Therapy · 2", "Specialty Care · 2", "Lab & Diagnostics · 2", "Women's Health · 1", "Pediatrics · 1". Templates seen: New Patient Appointment ("Comprehensive initial visit including health history review, physical exam, and care plan development.", Call for Price, 60 min), Follow-Up Visit (30 min), Sick Visit / Urgent Care Appointment, Annual Wellness Exam (60 min), Vaccination Appointment, Health Screening Panel, Telehealth Consultation (30 min), Mental Health Evaluation, Therapy Session (all "Call for Price"). Presenter then switches back to "Auto Dealership" + Save (41:40) → labels revert (Test Drives, Customers).

### 10b. Business Hours tab (41:45)
- Summary strip: clock icon + "Open 7 days a week"; right 7 day-initial toggle chips "S M T W T F S" (red-tinted when open).
- Card "Weekly Schedule" / "Toggle each day and set open/close times": one row per day — day-abbrev chip ("Sun", "Mon"…), day name, red toggle switch, open time input ("08:00 AM" with clock icon) → close time input ("05:00 PM"), computed hours ("9h"). Values: Sunday 08:00 AM–05:00 PM 9h; Mon–Fri 09:00 AM–06:00 PM 9h; Saturday 10:00 AM–04:00 PM 6h.
- Footer: "✓ Save Hours" (red) + note "Changes apply to the AI agent's scheduling responses". (These hours drive the booking-wizard time slots.)

### 10c. Stripe Payments tab (41:50 – 42:05)
- Card "Appointment Payment (Your Stripe Account)" (card icon) / "Clients pay booking fees directly into your Stripe account. These are different from the SaaS subscription keys."
- Status box (dark, check icon): "Stripe connected — clients can pay online" / "Your Stripe publishable key is saved. Update by entering new keys below."
- "Publishable Key (starts with pk_)" — text input showing the saved `pk_test_…` value; helper "Safe to store — this key is public-facing".
- "Secret Key (starts with sk_)" — masked input placeholder "•••••••••••••••••••• (enter new key to update)", right "Show" link (red); helper "Stored encrypted. Never shared with clients. Used server-side only to create payment intents."
- Button "✓ Update Stripe Keys" (red) + note "Get your keys at dashboard.stripe.com → Developers → API Keys".
- Info block (red heading) "Two Stripe accounts — how it works": "Plan subscriptions (Free → Pro → Business)" / "Charged to SaaS creator's Stripe account (set in server env vars)"; "Service payments from clients" / "Charged to your Stripe account — money goes directly to you".
- 42:05 presenter hovers "Open Portal" (`/portal/appointments`) — client portal / company registration continues in the next segment. The "Company registration" chapter content was not visible within 40:25–42:05 (the screen stayed on Settings).

## Connections

- **Services** (tenant list) ← added from industry **Service Catalog** templates or custom form → assigned per **AI Agent** (Edit Agent step 2) → the agent bound to a **Widget** / **Website** determines which services the voice AI discusses and which appear in the widget **Book** wizard (step 1). Changing the website's agent (Rex → Alex) changed the bookable services.
- **Knowledge** FAQs (from templates or custom) train the AI's answers; the website's FAQ section is separate content edited in the Website Builder.
- **Widget** embed (`/api/widget-script`, data-business-id/agent-id/position/color) = same voice widget shown on `/sites/{slug}`, storefront and catalog pages; Widget Templates generate one widget per agent.
- **Website Builder** (template, colours, font, slug, agent, content sections) → Save → public `/sites/{slug}`; "View Live" opens it. Pro plan lists "Website builder".
- Booking via widget → appointment record (Test Drives/Schedule, Customers/Patients), **Notifications** ("New Test Drive Booked"), emails via Resend (customer "…Confirmed — {Business}", owner "New {Term} — {Name} on {Date}"); email LOCATION/CONTACT come from **Settings › Business Profile**.
- **Business Hours** (Settings) → slot generation in the booking wizard (Sundays disabled in the wizard though Sunday shows open in hours — see open questions).
- **Plan** limits (Free: 1 agent / 5 bookings; Pro: 10 / 99; Business: unlimited) gate AI Agent activation (banner + "Agent limit reached") and bookings; upgrade via in-app Stripe payment modal → plan pill FREE→PRO in sidebar and usage counters update.
- **Industry** (Settings) drives terminology everywhere (Test Drives/Appointments, Customers/Patients, "Book Test Drive" button labels, email subjects) and the Service/FAQ/Agent template catalogs.
- **Stripe** split: platform keys (env) for SaaS subscriptions; tenant keys (Settings › Stripe Payments) for client deposits/payments (catalog "Book & Pay Deposit", notifications "New Booking Deposit Received").
- **Client Portal** (`/portal/...`) reachable from top-bar "Client Portal" and Settings banner; Support tickets come from clients.

## Open questions / unreadable

- Website $29/mo subscription mentioned in the brief was NOT shown on screen in this range (site already published; Pro plan includes "Website builder"). Unknown whether a separate paywall exists.
- "Custom FAQ" modal never opened (assumed same fields as Edit FAQ). Widget "Position" select options and Font select options not opened. Website Builder "Footer" accordion fields not expanded. Partners list "+ Add …" link label partly hidden by cursor.
- Second Trade-In FAQ template question text unreadable.
- Widget template card says colour "Teal" while the dot is red (#991b1b) — likely a label bug or a template default.
- Booking calendar dims Sundays although Business Hours shows Sunday open 08:00–17:00 (hours may have been changed after, or calendar disables a different set; unclear).
- No success toast captured after Stripe payment (jump cut at ~38:20); 3-D Secure/redirect not shown.
- Support route URL not seen. Notification row second item date read as "Tue, Oct 6, 11:00 AM" (one full-frame read suggested Oct 8).
- "Company registration" chapter (40:25) content not visible — screen remained on Settings through 42:05; presumably covered in the next segment (client portal / registration).
- Screenshot capture was flaky (frequent timeouts), so some transitions (e.g., 30:40 edit-modal open, 33:38 preview scroll through About/Services sections) were sampled sparsely.
