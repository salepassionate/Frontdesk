# Segment 03 — Storefront, Orders, Call Log/CRM, Leads, Test Drives, Schedule, Customers, AI Agents (19:50 – 30:10)

Source: https://www.youtube.com/watch?v=f61j4ExLAPs — frames drawn onto a canvas overlay and read at full + quadrant resolution (quadrants ≈ 0.93x native 1728x1080).
Naming follows segments 01/02. Shell (sidebar, top bar, theme) is identical to segment 02 §2a/§2b unless noted. Tenant still on the FREE plan in this range (plan pill "FREE").

## 1. Storefront Management `/dashboard/storefront` (19:52 – 20:40)

Already summarised at the end of segment 02 (§4j). Additional details:
- Top bar: storefront icon tile + "Storefront" / "Online inquiries, bookings & orders".
- Page header (not inside a card): "Storefront Management" (white bold ~26px) / "Catalog items, inquiries, bookings, and orders from your storefront" (grey).
- **Marketplace URL bar** (full width, dark-red tinted card, red store icon at left): caption "YOUR MARKETPLACE URL" (uppercase, letter-spaced, grey-white) above the URL text `http://localhost:3000/store/carfix-paqk` (very dim grey). Right: "Open" (ghost button, external-link icon, dim red text) and "Copy Link" (solid red, copy icon, white text).
- **4 stat cards** (equal width; each: small tinted icon tile top-left, uppercase label to the right of the icon, big bold number below):
  1. red box icon — "TOTAL ITEMS" — 5
  2. blue/teal store icon — "ACTIVE ON STOREFRONT" — 5
  3. purple message-square icon — "PENDING INQUIRIES" — 0
  4. red trending-up icon — "REVENUE" — $400 (presenter double-clicks/selects the "$400" text at ~20:26 while explaining revenue).
- **Tabs** (pill tabs, dark-red tint on active): "Items" (active, red text) · "Inquiries" · "Bookings" · "Orders". Only Items is shown in this video.
- **Items grid**: 4 columns of cards. Card = image (cover, ~16:10) with orange pill "Active" top-left and an external-link icon (white) top-right; below: title (white semibold), category with tag icon (grey), price (red bold). Items shown: Premium Consultation Package / Consulting / $250; Wheel Alignment & Balancing / Oil Change & Lube / $500; Car Battery / Brakes & Tires / $400; All-Season Car Tyres / Oil Change & Lube / $99; Premium Car Engine Oil / Oil Change & Lube / $50.
- 20:21 presenter clicks "Open" → public storefront opens in a new tab.

### 1a. Public storefront `/store/{slug}` (20:30 – 20:38) — LIGHT theme
- Header band: very dark maroon gradient (near-black → dark red, subtle vertical texture). Left-aligned content column (~560px wide, starts ~x 250 of 1728):
  - red rounded-square avatar with white letter "C" (business initial), 64px, soft shadow;
  - business name "CarFix" (white, bold ~26px);
  - below: globe icon + "store.callflowai.com/carfix-paqk" (dim grey, small) — a display/vanity domain, while the real route is `localhost:3000/store/carfix-paqk`;
  - search input (full column width, translucent dark, rounded 10px, magnifier icon): placeholder "Search CarFix's offerings...".
- Body background: very light pink/blush (#fdf0ef-ish).
- Section label "☆ FEATURED" (star icon orange, uppercase letter-spaced, grey-mauve).
- Featured product card (white, rounded 14px, thin warm/orange border + shadow, ~540px wide): image on top (cropped tyre photo) with white text label "Service" top-left (item type) and orange pill "☆ Featured" top-right; body: title "Premium Car Engine Oil" (bold, near-black), 2-line clamped description ("High-performance engine oil designed to keep your vehicle's engine running smoothly and efficiently. It helps reduce friction between engine components, supports better engine…"), feature chips (light pink pill, red text): "Carfax Certified", "Bluetooth", "Tow Package"; divider; footer: price "$50" (dark-red bold) left; right two buttons: "Inquire" (light pink bg, message-square icon, dark text, pink border) and "Book" (solid purple/violet #6d28d9, calendar icon, white text).
- Hovering the card shows status-bar URL `localhost:3000/catalog/ba174d73-51ca-4c96-b8e7-4de92d48ac2a` → card links to the public catalog item page (segment 01 §4).
- Section label "🏷 ALL OFFERINGS (0)" — in this recording it shows 0 and nothing below even though 5 items are active (the featured item is listed only under Featured; other items apparently not shown — possibly a bug or filtering by something; reproduce: Featured section + "All Offerings (n)" grid).
- Presenter returns to the dashboard tab at ~20:40.

## 2. Orders `/dashboard/orders` (20:41 – 21:52)

- Sidebar "Orders" active. Top bar: shopping-cart icon tile + "Orders" / "Purchase orders from customers".
- Page header: "Orders" (bold) / "Customers who purchased your catalog items" (grey). Right: "Refresh" button (dark-red tinted, red text, refresh icon).
- **4 stat cards** (label uppercase tiny grey; number bold, coloured): "TOTAL ORDERS" 1 (slate/grey number), "PAID" 1 (green — renders as a vertical green/teal bar artefact mid-animation, then "1"), "PENDING" 0 (orange), "REVENUE" $400 (blue).
- **Status filter pills**: "All (1)" (solid red, white text, active) · "Pending (0)" · "Confirmed (1)" · "Completed (0)" · "Cancelled (0)" (inactive = dark-red tint bg, red text). Counts update live (after completing: Confirmed (0), Completed (1)).
- **Order card** (full width, rounded 14px, slightly lighter bg):
  - Top row: product thumbnail (rounded 10px, ~80px) + title "Car Battery" (white semibold); under it a map-pin icon + "," (empty city/state → just a comma); business/customer name "CarFix" (dim grey); contact line in red: mail icon + "theblockchaincoders@gmail.com", phone icon + "1234567898". Top-right status badge: "◷ Confirmed" (blue tint pill, blue text) → later "Completed" (green tint pill, green text).
  - 4 info tiles in a row (rounded, darker bg, uppercase micro-labels): "SALE PRICE" $400 (blue bold); "PAYMENT" Paid (green); "DATE" Oct 5, 2026 (grey); "STRIPE REF" credit-card icon + "5c0nmqIxjp" (monospace, grey).
  - "SHIP TO" full-width tile: "Marine Engineer Office, Kolkata, West Bengal 12345" (grey).
  - "Add Fulfillment Info" link (red text, package icon) — not clicked.
  - "Tracking Timeline" collapsible row (blue-tinted bar, truck icon, blue text, chevron at right; after events exist a small count badge "1"/"2" next to the label). Clicking expands: spinner while loading → empty state "No tracking events yet. Add the first update below." (centered grey) + "+ Add Tracking Event" (blue text, tinted pill).
  - Footer: "Order ID: 33759635" (grey, left) and right "Update status:" label + status select pill (blue "Confirmed" with chevron; turns green "Completed").
- **Add Tracking Event form** (inline, inside the expanded timeline; 21:05 – 21:18): header "ADD TRACKING EVENT" (blue, uppercase, letter-spaced). Fields stacked full width (dark inputs):
  1. status/type select — default "Shipped" (chevron at right);
  2. title input — prefilled "Shipped" (auto-filled from the select);
  3. "Description (optional)" — presenter typed "New Care";
  4. "Location (optional, e.g. Chicago, IL)" — typed "Kolkata".
  Buttons: "+ Add Event" (solid blue, full width minus cancel) and "Cancel" (ghost, grey). While saving: button shows spinner + "Saving..." and dims.
- **Timeline entry** after save: circular icon (blue ring, truck icon) + title "Shipped" (blue), description "New Care" (grey), map-pin + "Kolkata", small badge "SHIPPED" (blue tint, uppercase); right: timestamp "Oct 5, 2026, 4:22 PM" and red trash icon (delete event).
- **Status change** (21:35 – 21:40): presenter sets "Update status" to Completed (native select; options not captured — presumably Pending / Confirmed / Completed / Cancelled matching the filter pills). Result: badge → "Completed" (green); an automatic timeline event is appended: green circle icon + "Order Delivered" (green) / "Order status changed to Completed" / badge "DELIVERED" (green) / "Oct 5, 2026, 4:22 PM". Previous "Shipped" event greys out (older events dimmed, newest highlighted). Timeline badge count → 2.
- After switching to "Confirmed (0)" filter (21:48): empty state inside the list area — rounded icon tile (dark-red, bag icon) + "No orders yet" (white semibold) + "When customers purchase your catalog items, their orders appear here." (grey).
- No email screens were shown during the Orders chapter in this recording (presenter only mentions customers get notified).

## 3. Call Log `/dashboard/conversations` (21:53 – 22:27)

- Sidebar label "Call Log" (message-square icon); hover URL `localhost:3000/dashboard/conversations`.
- Top bar: phone icon tile + "Call Log" / "Client call history and transcripts".
- Single big card: header icon tile (red phone-call icon in dark-red tile) + "Call Log" (bold) / "2 total calls · click any row to view transcript" (grey).
- Toolbar: search input (full width, magnifier) placeholder "Search by name, phone or email..."; right: "All Statuses" select (chevron).
- Table (header row on slightly lighter bg, uppercase letter-spaced grey labels): CLIENT · STATUS · DURATION · SENTIMENT · BOOKING · STARTED · (chevron column).
  - Row 1: "User One" (white) / "1234567898" (grey) · status pill "● completed" (white outline pill, grey dot) · "—" · "—" · "✓ Booked" (green) · "about 1 hour ago" (grey, relative time) · ">" chevron.
  - Row 2: "CarFix" / "1234567898" · "● completed" · "—" · "—" · "✓ Booked" · "about 1 hour ago" · ">".
  - (Both rows are bookings made via the booking form in segment 01 — hence no duration/sentiment.)
- **Call Details modal** (click a row; 22:08 & 22:16): centered dark card (~540px), thin red→green gradient line on top edge, dimmed/blurred backdrop. Header "Call Details" (bold) + subline "Oct 5, 2026 3:37 PM · User One · Duration unknown" (grey); close "×" top-right. Info strip (darker rounded box) with 3 columns of uppercase micro-labels: CALLER "User One" (bold) · PHONE "1234567898" · EMAIL "indianblockchaincoders@gmail.com". Section label "TRANSCRIPT" and centered empty text "No transcript available for this call" (grey). Row 2: "Oct 5, 2026 3:34 PM · CarFix · Duration unknown", email theblockchaincoders@gmail.com. Presenter: bookings made via the form have no conversation/transcript; voice calls show the transcript here.

## 4. Leads `/dashboard/leads` (22:27 – 22:42)

- Loading state: skeleton cards (4 stat placeholders + a big card) — 22:28.
- Top bar shows generic "Dashboard" (building icon, no subtitle) on this page (title mapping missing for /leads).
- Header row: icon tile (user-plus, red) + "Leads" (bold) / "AI-captured leads from call conversations" (grey); far right a small red-tinted pill "0 total".
- Filter pills (each tinted with its own colour): "All (0)" (active = white text on dark) · "New (0)" (blue) · "Contacted (0)" (orange) · "Qualified (0)" (purple) · "Converted (0)" (green; when active → solid green bg, white text) · "Lost (0)" (red).
- Search input: "Search by name, email, phone, or interest..."
- Empty state card (large, rounded, faint red border): red user-plus icon tile; "No leads yet" (white semibold); "Leads are captured automatically when the AI collects caller info during conversations." (grey, centered).
- With a filter active (Converted): "No leads match your filters" / "Try adjusting your search or filter."

## 5. Test Drives (industry-specific "Appointments") `/dashboard/appointments` (22:43 – 23:50)

- Sidebar "Test Drives" (calendar icon) has a chevron; it expands to a sub-item "Schedule" (`/dashboard/appointments/schedule`). The label is industry-specific (auto dealership → "Test Drives").
- Top bar: calendar emoji tile + "Test Drives" / "Manage client bookings & schedule".
- Card header: red calendar icon tile + "Test Drives" / "2 total · updates in real time"; right: "+ New Test Drive" (red gradient button) — not clicked.
- Toolbar: search "Search by name, phone or email..." + "All Statuses" select.
- Table columns: CLIENT · BUDGET / PRE-APPROVAL · SERVICE · SCHEDULED · PAYMENT · STATUS · ACTIONS.
  - Row "CarFix": "1234567898 ·" / "theblockchaincoders@gmail.com" (grey, under name) · budget col shows the interested item "Premium Car Engine Oil" (dim) · service "—" · "Oct 14, 2026" / "12:30 PM" · "Unpaid" (grey) · "● confirmed" (white outline pill) · actions.
  - Row "User One": "1234567898 ·" / "indianblockchaincoders@gmail.com" · "Product, Oil" (dim) + "Budget: 5000" (white) · "Oil Change & Multi-Point Inspection" · "Oct 6, 2026" / "9:30 AM" · "Unpaid" · "● confirmed".
  - ACTIONS: red clock icon, blue calendar-clock icon (reschedule), red eye icon (view details), then a dark select "Confirmed ⌄" (options not captured). For a completed row only the eye icon remains and the select shows "Completed".
- **Reschedule (inline, not a modal)** (23:01 & 23:18 – 23:45): clicking the blue calendar icon inserts a row under the actions: native `datetime-local` input "dd/mm/yyyy, --:-- --" with calendar icon, a purple "Save" button (calendar icon) and "×" cancel. The picker is the native Chrome calendar (month "October 2026", up/down arrows, Su–Sa grid, Clear/Today) + hour/minute/AM-PM columns. Presenter picked 14/10/2026 07:27 PM, then cancelled (×) — nothing saved.
- **Test Drive Details drawer** (eye icon; 23:05 – 23:13): right slide-over (~360px at 1728), header with red gradient band: "Test Drive Details" (bold) / "ID: 4964a792..." (truncated UUID), round close "×". Body:
  - pills "● confirmed" (outline) + "Unpaid" (grey tag);
  - "CUSTOMER INFORMATION" (red uppercase label) card with red icon rows: FULL NAME "CarFix"; PHONE "1234567898"; EMAIL "theblockchaincoders@gmail.com"; INTERESTED IN "Premium Car Engine Oil".
  - "TEST DRIVE" card: SCHEDULED "Oct 14, 2026 12:30 PM"; DURATION "45 minutes".
  - "NOTES": "Schedule an appointment for Premium Car Engine Oil. You'll receive a confirmation email." (grey)
  - "PAYMENT MANAGEMENT": green-outlined button "Mark as Cash Paid" (banknote icon).
  - "QUICK ACTIONS": "Mark Complete" (red gradient) + "Cancel" (red text ghost).
- **Mark Complete** (23:14 – 23:18): drawer closes; toast bottom-right "Status updated to completed" / "Email sent to theblockchaincoders@gmail.com" (green check, ×, red bottom line). Row → "● completed", select "Completed", only eye action remains; bell count 5 → 6 (a completion email is sent to the customer; email itself not shown).

## 6. Schedule `/dashboard/appointments/schedule` (23:48 – 24:30)

- Sidebar: "Test Drives" stays highlighted (parent) and child "Schedule" active (both with red left bar).
- Top bar: calendar tile + "Schedule" / "Manage your appointment calendar".
- 4 tinted stat cards (card bg tinted in its colour, icon tile left, number + label): "0 Today's Total" (red, calendar) · "0 Confirmed" (green, check-circle) · "0 Pending" (orange, alert-circle) · "0 Unpaid Today" (red, banknote).
- Two-column row:
  - **Month calendar card** (~40%): "October 2026" with "‹ Today ›" nav (red). Header SU MO TU WE TH FR SA; today (5) red text; selected day = red filled pill; days with appointments have a small red dot (6, 14); legend "● Has appointments".
  - **Day agenda card** (~60%): "Tue, Oct 6" / "1 test drive"; ‹ › arrows. Entry: time "9:30 AM" (red) / "45m", red dot, "User One" + "● confirmed" pill, "Oil Change & Multi-Point Inspection · 1234567898" (grey), "Unpaid" tag.
- **Upcoming · Next 30 Days** card: "2 scheduled"; rows with date block (red "OCT" + "6"/"14"), name, "9:30 AM · Oil Change & Multi-Point Inspection · 1234567898" / "12:30 PM · General · 1234567898", right "Unpaid" tag + status pill ("confirmed"/"completed").
- Clicking an entry opens a right **appointment drawer** (variant of §5): header = client name ("User One") / "9:30 AM · 45m"; pills status + Unpaid; "CLIENT INFORMATION" (name, phone, email, budget "5000"); "SERVICE" "Oil Change & Multi-Point Inspection" / "Price: $49.00"; "NOTES" (item description text); "TEST DRIVE STATUS" with "Mark Complete" + "Cancel"; "PAYMENT" with "Mark as Cash Paid". For a completed appointment (CarFix, "12:30 PM · 45m") the status section is hidden.
- **Mark cash payment** (24:10 – 24:22): "Mark as Cash Paid" expands inline: label "Cash amount received" (red), number input (spinner) — typed "600" — "Confirm Cash" (red, check-circle icon) + "Cancel" (ghost). Saving shows spinner. Drawer still shows "Unpaid" afterwards (no refresh), but Customers later shows "✓ Cash $600.00".

## 7. Customers `/dashboard/customers` (24:30 – 25:03)

- Top bar: people icon + "Customers" / "Customers profiles & activity".
- 4 stat cards (uppercase grey label, coloured number): "TOTAL CLIENTS" 2 (red) · "PORTAL ACCOUNTS" 1 (indigo) · "TOTAL TEST DRIVES" 2 (orange) · "TOTAL REVENUE" $0.00 (red) — revenue does not include the $600 cash. Initial load shows zeros.
- Card "Client Profiles" / "2 unique customers · click to expand test drive history"; search "Search by name, email, phone or budget...".
- Accordion rows: red circle avatar with initial ("C", "U"); name + blue tag "Portal Account" (only CarFix — the customer with a client-portal login); mail icon + email, phone icon + phone (grey). Right metrics (bold number, grey caption): "1 Appointments", "1 Completed" (0 for User One), "— Paid", "10/14/2026 Last Visit" (10/6/2026); chevron.
- Expanded (CarFix): tiles "INTERESTED IN" "Premium Car Engine Oil" and "PORTAL SINCE" "10/5/2026"; "APPOINTMENT HISTORY (1)" (red label); table DATE & TIME · SERVICE · DURATION · STATUS · PAYMENT · action: "Oct 14, 2026 12:30 PM" · "—" · "45 min" · "Completed" (green tint, check icon) · "✓ Cash" (green tag) + "$600.00" · "View" (red link).
- Initial (loading) state at 24:36 shows all zeros, "0 unique customers" and an empty list (no skeleton).
- Revisited at 29:20 after the Agent Studio booking: TOTAL TEST DRIVES 3; User One row → "2 Appointments, 0 Completed, — Paid, 10/6/2026"; expanded shows tiles "INTERESTED IN" "Oil Change" and "BUDGET RANGE" "500" (values from the most recent booking), "APPOINTMENT HISTORY (2)": "Oct 6, 2026 11:00 AM" and "Oct 6, 2026 9:30 AM", both "Oil Change & Multi-Point Inspection" · "45 min" · status "Confirmed" (red-tinted pill) · "Unpaid" · "View". Non-portal customers show "BUDGET RANGE" instead of "PORTAL SINCE".

## 8. AI Agents `/dashboard/agents` (25:04 – 26:05, again 29:50)

- Top bar: robot icon tile + "AI Agents" / "Configure voice agent personalities". Loading = skeleton (4 boxes + big card).
- **Plan-limit banner** (full width, amber/brown tinted bg, amber border): bot icon + "Agent limit reached (1/1) on Free plan" (amber text); right "Upgrade Plan" (dark-red gradient button).
- **Active AI Agents card**: header icon tile (red bot) + "Active AI Agents (1/1)" / "Your deployed voice agents handling client calls"; right "+ New Agent" (red gradient).
  - Agent row (rounded, slightly lighter): mic icon tile (red) + "Rex – Sales Coordinator" (white semibold) + "Active" pill (green tint, green text); subline "Voice: echo · friendly · high interruption" (grey) + red tag "2 services". Right actions: "▷ Test" (red text ghost pill), toggle icon (red, active/inactive switch), pencil (edit), trash (red).
- **AI Agent Templates** section: sparkles icon tile + "AI Agent Templates" / "Choose a specialist and activate in one click"; right red-tint pill "2 agents available".
  - Filter chips: "All" (solid red) · "Vehicle Sales & Test Drive Booking · 1" · "General Inquiry & Appointment Handling · 1".
  - Template cards (~300px wide, rounded 14px):
    1. **Rex** — bot icon tile (orange), orange tag "Auto Dealers" top-right; subtitle (orange) "Automotive Sales Coordin…"; grey "Vehicle Sales & Test Drive Booking"; capability chips "Test drive booking", "Vehicle availability check", "Trade-in inquiry intake", "+2 more"; "Best for: New car dealerships, Used car lots"; footer mic icon "Echo · Friendly"; buttons "⊙ Already Active" (red-tinted, disabled) + "Preview" (ghost). Card has faint red border (active).
    2. **Alex** — grey bot tile, grey tag "Any Business"; "General Business Recep…" / "General Inquiry & Appointment Handling"; chips "Appointment booking", "General inquiry handling", "Message taking", "+2 more"; "Best for: Any service business, General purpose reception"; "Alloy · Professional"; buttons "+ Activate Agent" (slate/grey-blue filled) + "Preview".
- **Upgrade Your Plan modal** (25:20, from "Upgrade Plan" / "New Agent" at limit): sparkles icon + "Upgrade Your Plan" / "Unlock more agents and bookings"; close ×; header has red/green gradient glow. Amber alert box: "You've reached the Free plan limit of 1 agent. Upgrade to create more." Three plan rows (cards with icon tile at left, features as check-circle chips, price right):
  - **Free** (shield icon) + red tag "Current" — "1 AI agent", "5 bookings total", "Basic voice widget", "Email support" — price "Free".
  - **Pro** (lightning icon, highlighted red border) — "10 AI agents", "Up to 99 bookings", "All voice features", "Priority support", "Website builder" — "$49 /month".
  - **Business** (building icon) — "Unlimited AI agents", "Unlimited bookings", "All Pro features", "Dedicated support", "Custom integrations" — "$199 /month".
  - Full-width red button "💳 Upgrade to Pro — $49/mo". Closed without upgrading.
- "Preview" was not opened in this recording.

### 8a. Edit Agent modal — step 1 "Agent Settings" (25:45 – 26:50)
Opened by the pencil icon. Centered modal (~560px at 1728), dark, rounded 16px. Header "Edit Agent" / "Step 1 of 2 — Agent Settings"; step dots at right ("1" red filled circle, "2" grey) + ×.
Fields (labels white ~13px, inputs dark filled, rounded 10px, red focus border):
1. **Agent Name \*** — text, "Rex – Sales Coordinator".
2. **Voice** (half width) — native select; options exactly: "Marin - Natural Female (recommended)", "Cedar - Natural Male (recommended)", "Alloy - Neutral", "Ash - Clear Male", "Ballad - Expressive Male", "Coral - Warm Female", "Echo - Male" (selected), "Sage - Calm Female", "Shimmer - Soft Female", "Verse - Versatile Male" (OpenAI Realtime voices).
3. **Personality** (half width) — options "Professional", "Friendly" (selected), "Formal", "Casual".
4. **Interruption Sensitivity** — options "Low - Let AI finish speaking", "Medium - Balanced", "High - Interrupt immediately" (selected).
5. **Language** — long native list (60+): "English" (selected, first), then alphabetical: Afrikaans, Albanian, Amharic, Arabic, Armenian, Azerbaijani, Basque, Belarusian, Bengali, Bosnian, Bulgarian, Catalan, Chinese (Mandarin), Croatian, Czech, Danish, Dutch, Estonian, Finnish, French, Galician, Georgian, German, Greek, Gujarati, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Irish, Italian, Japanese, Kazakh, Korean, … (continues; scroll arrow at bottom).
6. **Greeting Message** — textarea (3 lines): "Hey, thanks for calling CarFix! I'm Rex, the sales coordinator here. Whether you're looking to schedule a test drive, check on vehicle availability, or have questions about our current inventory, I'm here to help. What brings you in today?"
7. **System Prompt** — textarea (~5 lines visible, scrollable) + helper "Instructions for how the AI should behave on client calls". Content:
   "You are Rex, an enthusiastic and helpful AI automotive sales coordinator. Your goal is to engage callers, understand their vehicle needs, and book a test drive or dealership visit.
   BOOKING FLOW:
   1. Find out what type of vehicle they are interested in (new, used, certified pre-owned, EV, truck, SUV, etc.)
   2. Collect key preferences: make, model, budget range, and any must-have features
   3. Ask if they have a trade-in vehicle
   4. Collect full name and phone number
   5. Check availability and schedule a test drive or consultation with a sales advisor
   Be upbeat and knowledgeable. Help callers feel excited about finding their next vehicle. Never pressure — be helpful and let the experience speak for itself."
Footer: "Cancel" (ghost) + "Next: Assign Services →" (red gradient).

### 8b. Edit Agent — step 2 "Assign Services" (26:47 – 27:02)
Header "Edit Agent" / "Step 2 of 2 — Assign Services"; step 1 shows a check-circle, step 2 filled red. Info box (red-tinted): clipboard icon + "Which services can this agent discuss?" / "The AI will only recommend and answer questions about the services you select here. Different agents can have different service scopes." Search "Filter services..." + "Clear all" (red-tinted button). Row: "2 services available" (grey) and right red pill "2 selected". Service rows (selectable cards, selected = red border + red check-circle at left): "New Vehicle Test Drive" / "Scheduled test drive of a new model with a product specialist to experience all features firs…" / red duration tag "60m" / "$20.00"; "Oil Change & Multi-Point Inspection" / "Full synthetic or conventional oil change with 27-point vehicle inspection and tir…" / "45m" / "Starting at $49.00". Footer: left red text "2 services assigned"; "← Back" (ghost) + "Save Changes ⊙" (red gradient).
Save → modal closes, toast "Agent updated" (green check) bottom-right.

### 8c. Agent Studio `/dashboard/agents/{id}` (27:10 – 29:05)
Opened from the agent row (Test). Top bar: mic/robot tile + "Agent Studio" / "Configure and test live voice".
- Header: "← Back" link; bot icon tile + "Rex – Sales Coordinator" (bold) with "Active" pill (green) + "Voice: echo · friendly".
- Main tabs (pill group): "Configure" (sliders icon) · "Test Live" (play icon).
- **Configure tab**: card "Agent Configuration" / "Update how this agent behaves on client calls" with the same fields as the modal laid out wider: Agent Name *, Voice + Personality (2 cols), Interruption Sensitivity, Greeting Message (helper "First thing the AI says when the call connects"), System Prompt (tall textarea; rest below fold — presumably Language and Save button).
- **Test Live tab** has a sub-tab group: "Voice Call" (mic icon) · "Book Test Drive" (calendar icon; label industry-specific).
  - *Voice Call*: two columns. Left card "Live Test" / "Talk to your agent in real time": agent chip (bot icon, "Rex – Sales Coordinator", "echo voice · friendly", "Active" pill); large round red gradient mic button (~120px, glow); "Ready to test" / "Click the mic to start a call"; box "Testing tips": "· Allow microphone access when prompted", "· Test booking a test drive end-to-end", "· Ask about services, hours, and pricing". Right card "Conversation Transcript" / "Transcript appears here during the call"; empty state chat-bubble icon + "No conversation yet" / "Start a call to see the transcript in real time". (Voice call not started in this segment.)
  - *Book Test Drive* (manual booking form): card "Book Test Drive" / "Manually create a test drive for a customer". Fields (uppercase micro-labels, red asterisk for required):
    - "FULL NAME \*" (placeholder e.g. name) — "User One"; "PHONE" — "1234567890";
    - "EMAIL \*" placeholder "jane@example.com" — native validation bubble "Please fill out this field." shown when empty; then "indianblockchaincoders@gmail.com";
    - "BUDGET RANGE" placeholder "e.g. $400k–$700k" — "500"; "WHAT THEY'RE INTERESTED IN" placeholder "e.g. service name, product, or topic" — "Oil Change";
    - "SERVICE" select: "— No specific service —" (default), "New Vehicle Test Drive (60 min)", "Oil Change & Multi-Point Inspection (45 min)" → picked the latter;
    - "SELECT DATE \*" — big inline month calendar (‹ "October 2026" ›; Su–Sa; past days 1–4 hidden/blank, today 5 dim red, selected day solid red tile); caption "Selected: Tuesday, October 6" (red, small);
    - "SELECT TIME \*" — slot chips (red text on dark-red tint; selected = solid red): 10:30 AM, 11:00 AM, 11:30 AM, 12:00 PM, 12:30 PM, 1:00 PM, 1:30 PM, 2:00 PM, 2:30 PM, 3:00 PM, 3:30 PM, 4:00 PM, 4:30 PM, 5:00 PM (30-min slots; caption under: "Appointment at 11:00 AM on Tuesday, Oct 6");
    - "NOTES" textarea placeholder "Any additional notes or special requirements..." — typed "I want to book an appointment with a mechanic who can do the oil change for my car. You can give any text."
    - Submit "📅 Book Test Drive" (red; disabled with helper "Pick a time slot" until a slot is chosen; spinner while saving).
  - Success state (28:55): green check circle + "Test Drive Booked!" / "User One · Tue, Oct 6, 11:00 AM" + "Book Another" (ghost). Bell count increments (7 → 8).

### 8d. Emails after the booking (29:25 – 29:45, Gmail of the customer)
- Inbox list (sender display "onboarding" = `onboarding@resend.dev`, i.e. Resend's test sender), newest first:
  1. "Test Drive Confirmed — CarFix" – "✓ Test Drive Confirmed CarFix Hi User One, Your test drive has been successfull…" (16:30)
  2. "New Test Drive — User One on Oct 6, 2026" – "📅 New Test Drive Booked CarFix A new test drive has been booked…" (16:30) — business-owner notification.
  3. "[CallFlow AI] Test Drive completed — CarFix" – "Test Drive Update CarFix — CallFlow AI Client CarFix 123456789…" (16:24) — status-change notice (from Mark Complete).
  4. "Test Drive Completed — CarFix" – "★ Test Drive Completed CarFix Hi CarFix, Thank you for meeting with us! Your…" (16:24) — customer completion email.
  5. "Order Update — Completed: Car Battery" – "Order Update CarFix Hi CarFix, Your order for Car Battery has been…" (16:22) — from the Orders status change.
- **"Test Drive Confirmed" email body** (light pink page bg; centered card ~620px): header band dark-red→black gradient with "✓ Test Drive Confirmed" (white bold) and business name "CarFix" (small, pinkish). Body: "Hi **User One**," / "Your test drive has been successfully booked. Here are your details:". Details box (light pink bg, pink border, rounded): micro-labels in dark red uppercase with values bold dark: DATE & TIME "Tuesday, October 6, 2026 at 11:00 AM GMT+5:30"; ITEM / SERVICE "Oil Change & Multi-Point Inspection"; BUDGET RANGE "500"; LOCATION "Marine Engineer Office, Kolkata, West Bengal" (business address); CONTACT "1234567898 · theblockchaincoders@gmail.com" (business phone + email link). (Rest of email below fold, not shown.)
- 29:50 back to dashboard (Customers, then AI Agents). 30:09 Services page begins (next segment): "Services" / "2 services in your catalog" + "+ Custom Service"; rows with drag handle, clipboard icon, name, "60 min · $20.00", description, edit/delete; "Service Catalog" / "15 services across 7 specialties — click to add" with chips All Specialties · 15, New Vehicles · 3, Used Vehicles · 2, Finance & Trade-in · 3, Service & Maintenance · 3, Electric & Hybrid · 2, Accessories & Upgrades · 1, Fleet & Business · 1.

## Connections
- **Storefront page** "Open" → public `/store/{slug}`; item card → public catalog item page `/catalog/{uuid}` (segment 01 §4); "Inquire" → storefront Inquiries tab / Pending Inquiries count; "Book" → booking (Bookings tab, Test Drives); purchases via Stripe → Orders + Revenue ($400 = the Car Battery order).
- **Orders**: Stripe purchase from the public item page creates an order (Paid, Stripe ref, ship-to address). Tracking events and status changes are visible to the customer (Client Portal) and send emails ("Order Update — Completed: Car Battery"). Status change auto-appends a timeline event ("Order Delivered").
- **Call Log** rows = conversations/bookings from the voice widget or booking form; "✓ Booked" flags a booking. Form bookings have no transcript. Leads are created only when the AI collects caller info during a voice conversation.
- **Test Drives** (appointments) ← widget Book tab, voice-agent bookings, public storefront "Book", Agent Studio manual form. Mark Complete → status completed + emails (customer "Test Drive Completed", owner "[CallFlow AI] Test Drive completed") + notification bell. Reschedule inline. View drawer = same data as Schedule drawer.
- **Schedule** = calendar view of the same appointments; drawer allows Mark Complete / Cancel / Mark as Cash Paid (amount) → Customers payment column "✓ Cash $600.00".
- **Customers** aggregates appointments per unique email/phone; "Portal Account" tag when the customer has a client-portal login (Portal Since date); shows latest Interested In / Budget.
- **AI Agents**: plan limits (Free = 1 agent, 5 bookings) gate "New Agent" → Upgrade modal (Free/Pro/Business). Templates per industry (Rex for Auto Dealers, Alex generic). Agent settings (voice, personality, interruption, language, greeting, system prompt) drive the live voice agent; "Assign Services" scopes which Services (from /dashboard/services) the agent can discuss; agent row shows "2 services". Agent Studio Test Live = voice test + manual booking form; manual booking sends customer confirmation + owner notification emails and appears in Customers/Test Drives/Schedule.
- Notification bell count increments on every booking/status event (5 → 6 → 7 → 8 in this range).

## Open questions / unreadable
- Orders "Update status" options and the Add Tracking Event type select options were not opened on screen (native select). Likely: Pending / Confirmed / Shipped? / Completed / Cancelled; event types maybe Processing, Shipped, In Transit, Out for Delivery, Delivered.
- "Add Fulfillment Info" was not clicked.
- Storefront Inquiries/Bookings/Orders tabs not opened; public storefront "ALL OFFERINGS (0)" despite 5 active items — unclear (bug or only non-featured items counted, but 4 non-featured exist).
- Test Drives action icons: red clock icon purpose not shown (possibly "mark no-show"/history); status select options not opened; "+ New Test Drive" not clicked.
- The CarFix row stayed "confirmed" in the table for a few seconds after "Mark Complete" (no instant refresh) — rebuild should refresh immediately.
- Cash payment: drawer still showed "Unpaid" after Confirm Cash, Customers showed "— Paid" in summary but "✓ Cash $600.00" in history; Customers TOTAL REVENUE stayed $0.00. Probably only history reads the payment correctly.
- Agent "Preview" (template) and the toggle icon on the agent row were not used. Configure tab below-the-fold content (Language, Save button) not shown. Voice Call test not performed in this segment.
- Language list beyond "Korean" not captured (presenter mentions 60+).
- Full email bodies for the other four emails not opened in this range.
- Leads page top-bar shows generic "Dashboard" title (missing mapping) — copy as-is or fix.
