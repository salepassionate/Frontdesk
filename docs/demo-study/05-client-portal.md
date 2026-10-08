# Segment 05 — Client Portal, auto client account, client->business switch (42:00 – 54:40)

Source: https://www.youtube.com/watch?v=f61j4ExLAPs, 2520s–3280s. Video frame 1728x1080 (read at native res via canvas crops). Theme: dark (near-black #0b0b0f-ish bg, cards slightly lighter #141418, red accent ~#dc2626/#991b1b, green for success, blue for "shipped"). Same font/style system as the business dashboard (see 02 §5).

## 0. Entry from business dashboard (42:00 – 42:25)

- Still on `/dashboard/settings` › Stripe Payments tab (see 04 §10c). Presenter hovers the green "Client Portal Active" banner's "Open Portal" button, then clicks the top-bar **"Client Portal"** pill (blue-tinted, home icon). Status-bar hover URL for both: `localhost:3000/portal/appointments`.
- Result: lands on `/portal/appointments` (My Appointments). No re-login needed — same email has both Agent and Client accounts.

## 1. Client Portal shell (layout common to all `/portal/*` pages)

### 1a. Sidebar (left, ~270px at 1728 wide; slightly lighter than page bg; right border)
- Header: red rounded-square icon tile (building/receipt glyph, white) + **"My Account"** (bold white) / "CallFlow AI" (grey small).
- User card (rounded, faint red/dark tint, border): red rounded avatar with initial **"T"**, name truncated "theblockchaincoder…" (bold, ellipsis), sub "Client Account" (grey); right: small person icon (grey).
- Section label: "MY ACCOUNT" (tiny, uppercase, letter-spaced, grey).
- Nav items (each: 32px rounded icon tile on dark bg + title (white-ish, medium) + grey subtitle; active item = red-tinted rounded background, red-tinted border, red icon tile, red 3px left accent bar, chevron ">" at right):
  1. **My Purchases** — "Items you have purchased" (shopping-bag icon) → `/portal/purchases`
  2. **My Appointments** — "Scheduled appointments" (calendar icon) → `/portal/appointments`
  3. **My Bookings** — "Deposit bookings" (home/house icon) → `/portal/bookings` (inferred)
  4. **My Inquiries** — "Questions & agent replies" (speech-bubble icon) → `/portal/inquiries` (hover URL seen)
  5. **Support** — "Get help from the busin…" (truncated; chat-square icon)
  6. **Browse Catalog** — "Browse the catalog" (red-ish icon tile, store/stack icon)
- Bottom (above Sign Out), only when the email also owns a business: card **"Agent Dashboard"** — "Switch to your business dashboard" (red icon tile with grid/dashboard glyph, chevron right; red-tinted card). Hidden while the page is loading (appears after the session/profile fetch). Clicking it returns to `/dashboard`.
- Bottom: **"Sign Out"** (red text) / "End your session" with red-outlined logout icon tile.
- While a page is loading, the user card and Agent Dashboard card are not rendered (skeleton-less; nav shifts up) and the main area shows the page title + centered red spinner.

### 1b. Main area
- Page title (bold ~28px white) + subtitle grey (either a description or the client email "theblockchaincoders@gmail.com").
- Top-right actions: "⟳ Refresh" small red-text ghost button (red-tinted border), and on some pages a red square icon button (e.g. shopping-bag on My Purchases) or "Browse Catalog" ghost button (My Bookings).

## 2. My Appointments `/portal/appointments` (42:26, 42:51 – 42:57)

- Title "My Appointments", subtitle = client email "theblockchaincoders@gmail.com". Top-right "⟳ Refresh".
- Section label "HISTORY · 1" (tiny uppercase grey).
- Appointment card (full width, dark, rounded 12px, border):
  - Left date tile (green-tinted for completed): "OCT" small / "14" big (green).
  - Badges row: "◎ Completed" (green pill, check-circle icon) + "✓ Paid (Cash)" (green pill).
  - Title "General Appointment" (bold white).
  - Meta: red clock icon "12:30 PM" · red calendar icon "Wednesday, October 14, 2026".
  - Right: red chevron (expand/collapse).
- Expanded (42:54): section label "APPOINTMENT DETAILS" (red, uppercase); two-column rows: phone icon (red) "1234567898" | mail icon (red) "theblockchaincoders@gmail.com" (right column, aligned right-ish); calendar icon "Interest: Premium Car Engine Oil"; then a notes line (grey, indented, darker inset bar) "Schedule an appointment for Premium Car Engine Oil. You'll receive a confirmation email." Card gets a subtle red gradient at bottom when expanded.

## 3. My Purchases `/portal/purchases` (42:30 – 42:50)

- Title "My Purchases", subtitle "Items you have purchased". Top-right "⟳ Refresh" + red square shopping-bag icon button.
- Initial load: spinner centered.
- Purchase card:
  - Header: product thumbnail (rounded 8px, ~90px square, white bg photo of car parts) + title **"Car Battery"** (bold) + category chip "Brakes & Tires" (red text on red-tinted pill). Top-right status pill "◎ Completed" (green).
  - Stat boxes row (3 equal boxes, dark with border): "PURCHASE PRICE" / **"$400"** (red, bold; this box red-tinted); "PAYMENT" / **"Payment Received"** (green); "DATE" / "Oct 5, 2026" (grey).
  - Collapsible bar (red-tinted full width): truck icon + **"Order Timeline"** (red) + count badge "2" (red pill); chevron at right. Expanding shows a spinner first, then a vertical timeline:
    - Event 1: grey circular icon (truck) + **"Shipped"** (grey/muted heading) / "New Care" (note text entered by business) / pin icon "Kolkata" (location) / badge "SHIPPED" (blue pill). Right: timestamp "Oct 5, 2026, 4:22 PM".
    - Event 2: green ring check icon + **"Order Delivered"** (green) / "Order status changed to Completed" / badge "DELIVERED" (green pill). Right: "Oct 5, 2026, 4:22 PM".
  - Footer: business name "CarFix" (grey small); red phone icon "1234567898" · red mail icon "theblockchaincoders@gmail.com" (red text links); receipt icon "Ref: nhSc3nmqkjp" (order reference, small, grey). Right: "↗ View Item" (red ghost button) → item page.
  - (Timeline events mirror the business's order-status updates/tracking notes from Orders, see 03 §2.)

## 4. My Bookings `/portal/bookings` (42:57 – 43:05)

- Title "My Bookings", subtitle client email. Top-right ghost button "⌂ Browse Catalog" (red text, red-tinted border).
- Section label "ACTIVE · 1" (red, uppercase).
- Booking card: thumbnail (tyre/wheel photo) + status pill "◎ Confirmed" (red-tinted) + title **"Premium Car Engine Oil"** + pin icon with "," (empty location) + category chip "Oil Change & Lube". Below: two columns "PRICE" / **"$50"** (red) and "BUSINESS" / "CarFix" (grey). Link "↗ View Item" (red, small).
- These are deposit bookings ("Book & Pay Deposit" from catalog item page).
- After a new deposit (45:20) the list shows 2 cards, newest first: "Wheel Alignment & Balancing" ($500, Confirmed, Oil Change & Lube) above "Premium Car Engine Oil" ($50). NOTE: PRICE shows the item price ($500), not the $50 deposit.

## 5. My Inquiries `/portal/inquiries` (43:05 – 43:18)

- Title "My Inquiries", subtitle "Questions you sent to businesses — and their replies". (No Refresh button seen.)
- Inquiry card (expandable, chevron ^ at top-right when open):
  - Header: thumbnail (tyre) + **"Premium Car Engine Oil"** + row: pin icon "," + price "$50" (red) + status pill "◎ Replied" (red-tinted) + "Sent Oct 5, 2026" (grey small).
  - "YOUR MESSAGE" (tiny uppercase label) → read-only bordered box (white border, rounded) with the client's message in grey: "Hi, I'm interested in Premium Car Engine Oil. Could you provide more details?" (presenter selected the text — it is selectable).
  - "REPLY FROM CARFIX" label + right-aligned date "Oct 5, 2026" → reply box (red-tinted bg, white text) with the business's reply text (demo text was lorem-like "Storefront Management Catalog items, inquiries, bookings, and orders from your storefront, …" repeated).
  - "Contact CarFix directly: **1234567898** theblockchaincoders@gmail.com" (email red underlined link).
  - "↗ View item" red link → `/catalog/{id}` item page.
- Inquiries are created by "Ask a Question" on an item page (see §8d); the business replies from Storefront/Leads (03).

## 6. Support `/portal/support` (43:18 – 43:58)

- Title "Support", subtitle "Get help from the business".
- Two-column layout: left list panel (~1/4 width) + right conversation panel (large dark rounded card).
- Left header: **"My Tickets"** (bold) + right "+ New" (red text, red-tinted pill button).
- Empty state (left): red chat-bubble outline icon + "No tickets yet". Right empty state: red chat-bubble icon + **"Select a ticket"** / "or create a new support request".
- Click "+ New" → inline form card at top of list: label "New Support Request" (red small), text input placeholder "Describe your issue briefly" (focused: white border), buttons **"Create"** (solid red, wide) + "Cancel" (grey text). While submitting: button text "Creating…" (dimmed).
- Ticket list item: title "Car" (subject = what was typed), status pill "open" (red-tinted, lowercase), date "10/5/2026" right. Active ticket = red-tinted row.
- Conversation panel (ticket selected):
  - Header: "<" back chevron + title "Car" + sub "Opened 10/5/2026".
  - Empty thread: centered grey "No messages yet. Send your first message below."
  - Composer at bottom: paperclip icon (red, left) → file picker; text input placeholder "Type your message... (Enter to send)" (rounded, focus = white border); square red send button (paper-plane icon) at right.
  - When a file is picked (43:45): an attachment strip appears above the composer (red-tinted bar): image icon + filename "3.jpg" (red) … size "58 KB" + "×" remove.
  - Own messages: right-aligned red gradient bubbles, white text, timestamp "4:47 PM" small inside bubble. Example: "I want to create a support ticket because I want some more details about any product." Image attachment message: bubble containing a chip (image icon + "3.jpg") + "4:47 PM". (Attachment shown as file chip, not inline preview.)
- Tickets appear in the business dashboard's Support page (04 §9: "Support Tickets / Client support requests — reply to help them").

## 7. Browse Catalog (public marketplace) `/catalog` (43:58 – 44:40)

- Clicking "Browse Catalog" in the portal sidebar (hover URL `localhost:3000/catalog`) opens a full-width public page WITHOUT the portal sidebar.
- Top bar: left red rounded icon (house/home) + "CallFlow AI" (bold white); right **"Agent Login"** solid red small button (hover URL `localhost:3000/dashboard` — returns the logged-in owner to the business dashboard; for others leads to login).
- Heading **"Explore Services & Products"** (bold ~32px) / "4 items available" (grey). With no matches: subtitle "No items match your filters"; while fetching: "Loading items…" + grid of skeleton cards.
- Left filter panel (rounded dark card, sticky):
  - "FILTERS" (red tiny uppercase).
  - "SEARCH" label + input with magnifier icon, placeholder "Title, category..."
  - "INDUSTRY" list (single-select, each emoji + label; active = red text on red-tinted row): 🌐 All Industries, 🏠 Real Estate, ⚖ Legal Services, 🏥 Medical & Healthcare, 🚗 Auto Dealership, 💇 Salon & Spa, 💪 Fitness & Wellness, 📚 Education & Tutoring, 🔧 Home Services, 🛡 Insurance, 🏨 Hospitality & Travel, 🛍 Retail & Shopping, 🏢 Other Business.
  - "CATEGORY" select: "All Categories" (chevron).
  - "ITEM TYPE" list: All Types (active red), Services, Products, Listings.
  - "PRICE RANGE": two inputs "Min" / "Max".
  - **"Apply Filters"** solid red full-width button.
- Active filters appear as removable chips above the grid (e.g. "⚖ Legal Services ×", "Product ×", red-tinted).
- Empty result: centered icon (red ring with ×) + **"No items found"** / "There are no services, products, or listings that match your current filters." + "Clear All Filters" (red text button).
- Selecting a filter triggers a reload with skeleton cards (6 placeholder cards).
- Item cards (3 per row, ~180px wide at 800 scale; rounded, dark):
  - Image (top ~100px) with top-left type badge ("⚙ Service" blue-tinted, "⬢ Product" purple-tinted) and top-right orange **"Featured"** pill.
  - Category line with tag icon: "OIL CHANGE & LUBE" / "BRAKES & TIRES" (uppercase grey small).
  - Title bold ("Wheel Alignment & Balancing", "Car Battery", "All-Season Car Tyres", "Premium Car Engine Oil").
  - 2-line description truncated with "…".
  - Price red bold ("$500", "$400", "$99").
  - Business line: small red logo + "CarFix · Kolkata".
  - Full-width red gradient button **"View Details ↗"** → `/catalog/{uuid}` (e.g. `localhost:3000/catalog/f007481a-4968-4ee5-bd62-21f71b9aebee`).
- This marketplace aggregates storefront-enabled items from ALL businesses (only CarFix has items in the demo).

## 8. Public item page `/catalog/{id}` (44:40 – 46:20)

(Largely the same page as 01 §4; recorded here as seen from the client.)
- Top bar: "← Back to Catalog" (red, left), right red tag icon + "CallFlow AI".
- Left column: large image (rounded) with "☆ Featured" orange pill top-left and "active" orange pill top-right; thumbnail strip (3 thumbs, active one red border). Below a card: **"$500/session"** (red, ~32px bold), title "Wheel Alignment & Balancing", chips "Oil Change & Lube" (red-tinted) + "Service" (blue-tinted); feature chips grid (red text, ✓ prefix): Carfax Certified, One Owner, Navigation, Sunroof, Bluetooth, Third Row, Tow Package, New Brakes, New Tires, Lane Assist, No Accidents, Warranty Included, Apple CarPlay, Android Auto, Low Mileage, All-Wheel Drive, Car, Oil; "ABOUT THIS ITEM" (red label) + description paragraph.
- Right column card: "$500/session" (red) / "Per Session"; stacked buttons: **"💳 Book & Pay Deposit · $50"** (red-tinted), **"📅 Schedule"** (red-tinted), **"💬 Ask a Question"** (neutral dark); info rows (red-tinted boxes): "🎙 AI Agent available — use the phone button at the bottom-right"; "💳 Secure Deposit via Stripe" / "Pay $50 to reserve your spot. Confirmed within 1-2 business days."; "📅 Book an Appointment" / "Select a date that works for you. Confirmation sent by email."
- "OFFERED BY" card: red logo tile + "CarFix" / "Kolkata, West Bengal"; red phone "1234567898"; red mail "theblockchaincoders@gmail.com".
- Floating bottom-right red round phone button with "Talk to AI" label above it.

### 8a. Book & Pay Deposit modal (44:47 – 45:15)
- Step 1: header "Book & Pay Deposit" / "$50.00 Deposit · Wheel Alignment & Balancing", × close (round dark button). Red-tinted info box: "Pay a **$50.00** deposit to book **Wheel Alignment & Balancing**. The business confirms within 1–2 business days." Inputs prefilled from client account: name "CarFix", email "theblockchaincoders@gmail.com", phone "1234567898". Button **"💳 Continue to Payment →"** (solid red full width).
- Loading state: spinner in modal body.
- Step 2 (embedded Stripe Payment Element inside the same modal, dark-themed — NOT a redirect to Stripe Checkout): note row "💳 Secured by Stripe · Deposit may be refundable if booking is not confirmed."; "BILLING DETAILS": name ("CarFix"), "Address line 1 *" ("Marine Engineer Office"), row "City *" ("Kolkata") | "Postal code" ("700023"), country select ("United States"); then Stripe fields "Card number" (4242 4242 4242 4242, VISA logo), "Expiration (MM/YY)" (04 / 39) | "Security code" (123, card icon), "Country" select (India). Button **"💳 Pay Deposit · $50.00"**; link "← Back" (grey). While paying: "Processing…" and Stripe's 3-D Secure test challenge overlay (white modal with VISA logo + progress bar, "CANCEL" link) appears.
- Success: red check in red ring, **"Booking Confirmed!"**, "Deposit paid. Check your email for details. The business will be in touch within 1–2 business days.", "Ref: pi_3UN9v8SHn7y7nN5c1tp72D08" (Stripe PaymentIntent id), button **"View My Bookings"** (solid red) → `/portal/bookings`, "Close" (grey text).

### 8b. Schedule an Appointment modal (45:38 – 45:56)
- Header "Schedule an Appointment" / "Wheel Alignment & Balancing", × close.
- Text: "Schedule an appointment for **Wheel Alignment & Balancing**. You'll receive a confirmation email."
- Prefilled inputs: name, email, phone.
- "PREFERRED DATE *" native date input (dd/mm/yyyy, "15/10/2026", calendar icon).
- "SELECT TIME *" grid 3 columns × 6 rows of slot buttons (red text, dark red-tinted bg): 9:00 AM, 9:30 AM, 10:00 AM, 10:30 AM, 11:00 AM, 11:30 AM, 12:00 PM, 12:30 PM, 1:00 PM, 1:30 PM, 2:00 PM, 2:30 PM, 3:00 PM, 3:30 PM, 4:00 PM, 4:30 PM, 5:00 PM, 5:30 PM (30-min slots across business hours). Selected = solid red with white text.
- Textarea "Additional notes (optional)" — presenter typed "Schedule an appointment for Wheel Alignment & Balancing You'll receive a confirmation email."
- Button **"📅 Confirm Appointment"** (red, dimmed until slot chosen) → "Scheduling…" spinner.
- Success: red check, **"Appointment Scheduled!"**, "Thursday, October 15 at 12:30 PM", "Confirmation sent to theblockchaincoders@gmail.com", button **"Done"**.
- Shows up in business dashboard Recent Bookings as "CarFix · Oct 15, 2026 12:30 PM · confirmed" (seen 46:32).

### 8c. Ask a Question modal (46:00 – 46:06)
- Header "Ask a Question" / item title, ×. Prefilled name/email/phone + textarea prefilled "Hi, I'm interested in Wheel Alignment & Balancing. Could you provide more details?". Button "Send…" → "Sending…" spinner.
- Success: red check, **"Inquiry Sent!"**, "The business will reply to **theblockchaincoders@gmail.com** shortly.", button "Done". → appears in portal My Inquiries and in business Leads/inquiries.

### 8d. Talk to AI (46:10 – 46:20)
- Clicking the floating phone button opens the voice widget panel (bottom-right white card): header red mic tile + "CarFix" / "● AI Receptionist", × close; empty area chat icon + "Conversation will appear here"; greeting "Hi! I'm the AI agent for Wheel Alignment & Balancing. Ask me anything — pricing, availability, or to schedule an appointment."; big red mic button + "Tap to start"; footer "Powered by CallFlow AI". (Same widget as 01 §1a, light theme.)

## 9. Back to Agent dashboard (46:24 – 46:35)

- On `/catalog`, click top-right **"Agent Login"** → `/dashboard` (Overview) directly (already authenticated). Recent Bookings list now shows the new rows: CarFix 1234567898 — Oct 15, 2026 12:30 PM "confirmed"; CarFix — Oct 14, 2026 12:30 PM "completed"; User One rows (Budget: 5000/500) Oct 7/Oct 6 "confirmed". Top bar bell shows badge "3".
- 46:40 Schedule page shows the new CarFix Oct 15 12:30 PM "General" row ("Unpaid" grey tag + "confirmed"); the Oct 14 CarFix row has "Paid (Cash)" red tag + "completed". Customers page: TOTAL CLIENTS 2, PORTAL ACCOUNTS 1, TOTAL TEST DRIVES 5, TOTAL REVENUE $0.00; "CarFix" row with blue "Portal Account" badge, 2 Appointments / 1 Completed / — Paid / 10/15/2026 Last Visit; "User One" (indianblockchaincoders@gmail.com, 1234567898) 3 / 0 / — / 10/7/2026.

## 10. Auto client-account flow (website booking without an account) (47:15 – 49:45)

1. **Booking on tenant website** `/sites/carfix` (47:15 – 47:55): floating widget → "Book" tab wizard (see 04 §5): "Select a Service" (cards "New Vehicle Delivery Appointment · 90 min · $50.00", "Service. · 60 min · $120.00") → Next → "Pick a Time" (Wed, Oct 14; slots 9:00 AM…4:00 PM, 3 cols) → "Your Details" (summary chips "Service." + "Wed, Oct 14 · 1:00 PM - 2:00 PM (60 mins)"; FULL NAME * "User One"; EMAIL * "indianblockchaincoders@gmail.com"; PHONE "1233456789"; BUDGET RANGE "4900"; NOTES text) → "Book Test Drive" → "Booking…" → success "Test Drive Booked!" "Wed, Oct 14 at 1:00 PM – 2:00 PM (60 mins)" "Check your email for confirmation details".
   - Business side: Customers → User One now 4 appointments, last visit 10/14/2026; TOTAL TEST DRIVES 6; bell badge 4. Booking is matched to the existing customer record by email (no portal account yet; PORTAL ACCOUNTS still 1).
2. **Gmail inbox list** (48:08) — sender display "onboarding" (Resend onboarding sender). Subjects visible (newest first): "Test Drive Confirmed — CarFix", "New Test Drive — User One on Oct 14, 2026", "New Test Drive — CarFix on Oct 15, 2026", "Test Drive Confirmed — CarFix", "New Booking Deposit — CarFix reserved Wheel Alignment & Balancing" ("New Booking Deposit Received C…"), "Booking Deposit Confirmed — Wheel Alignment & Balancing" ("Item Booked! CarFix Hi CarFix, Your booking depos…"), "New Test Drive — User One on Oct 7, 2026", "[CallFlow AI] Test Drive completed — CarFix" ("Test Drive Update CarFix — CallFlow AI Client CarFix 123456789…"), "Test Drive Completed — CarFix" ("★ Test Drive Completed CarFix Hi CarFix, Thank you for meeting with us!…"), "Order Update — Completed: Car Battery" ("Order Update CarFix Hi CarFix, Your order for Car Battery has been up…").
3. **Customer confirmation email** "Test Drive Confirmed — CarFix" (48:10): dark-red gradient header "✓ Test Drive Confirmed" / "CarFix"; body "Hi **User One**," "Your test drive has been successfully booked. Here are your details:"; pink details box with red uppercase labels: DATE & TIME "Wednesday, October 14, 2026 at 1:00 PM GMT+5:30"; ITEM / SERVICE "Service."; BUDGET RANGE "4900"; LOCATION "Marine Engineer Office, Kolkata, West Bengal"; CONTACT "1234567898 · theblockchaincoders@gmail.com" (link). Footer text "If you need to reschedule or cancel, please contact us at least 24 hours in advance. You can also manage your bookings through our client portal." + red button **"View in Client Portal →"** (href `localhost:3000/portal`) + "This email was sent by CarFix via CallFlow AI".
4. Clicking the button (opened in new tab) → not logged in as this client → redirected to **Client Portal login** `/portal/login?redirect=%2Fportal`.

### 10a. Client Portal sign-in `/portal/login` (48:35)
- Centered on dark page: red rounded-square icon (house) → **"Client Portal"** (bold) / "Sign in to manage your appointments" (grey).
- Card: "Email Address" (input with mail icon), "Password" (lock icon, eye toggle at right), **"Sign In"** (red gradient full width). Below: "New here? **Create a client account**" (red link), "OR" divider, ghost red button "🔒 Agent / Dashboard Login" (→ business `/login`).
- Browser autofilled another email (daulat0092@gmail.com); presenter clicked "Create a client account".

### 10b. Create client account `/portal/register` (48:40 – 48:55)
- Same header icon; **"Create your account"** / "Access your appointments & bookings".
- Fields: "Full Name" (person icon, placeholder "Jane Smith"), "Email Address" (mail icon, placeholder "you@example.com"), "Password" (lock, eye toggle). Button **"Create Account"** (red). Footer "Already have an account? **Sign in**" (red).
- Filled: User One / indianblockchaincoders@gmail.com (same email used in the website booking) / password.

### 10c. Check your email (49:04)
- Same route `/portal/register` shows success state: red circle check icon, **"Check your email"**, "We sent a confirmation link to **indianblockchaincoders@gmail.com**. Click the link to activate your account and access your client dashboard."
- Box "WHAT TO EXPECT" (red label): numbered (red numbers) 1 "Check your inbox (and spam folder)", 2 "Click the "Confirm your email" link", 3 "You'll be taken directly to your appointments dashboard". Link "Back to login" (red).

### 10d. Verification email (49:17)
- Default **Supabase Auth** email: from "Supabase Auth <noreply@mail.app.supabase.io>", subject "Confirm your email address", body "Follow the link below to confirm this email address and finish signing up." link "Confirm email address"; footer "You're receiving this email because you signed up for an application powered by Supabase ⚡" / "Opt out of these emails". (Auth = Supabase.)
- Clicking it opens `localhost:3000/portal/appointments` (tab title "Client Portal — CallFlow AI | CallFlow AI"). Presenter then signs in on `/portal/login` with the new email/password (49:30) → `/portal/appointments`.

## 11. New client's portal (User One) (49:44 – 51:40)

- Sidebar user card: avatar "I", "indianblockchainco…" / "Client Account". No "Agent Dashboard" card (this email has no business).
- My Appointments subtitle "indianblockchaincoders@gmail.com".
- **Activation banner** (only for clients without a business; red-tinted card full width): red grid icon tile + **"Want to manage your business?"** / "Activate your free Agent Dashboard — manage catalog, AI receptionist & client bookings." Right: **"→ Activate Now"** (solid red button).
- Section label "UPCOMING · 4" (red). The previous widget/voice bookings made with this email are now visible (linked by email):
  - Oct 14 "Service." 1:00 PM · Wednesday, October 14, 2026 — "◎ Confirmed" (red pill).
  - Oct 7 "New Vehicle Test Drive" 12:30 PM · Wednesday, October 7, 2026 — Confirmed.
  - Oct 6 "Oil Change & Multi-Point Inspection" 11:00 AM · Tuesday, October 6, 2026 — Confirmed.
  - Oct 6 "Oil Change & Multi-Point Inspection" 9:30 AM — Confirmed.
  - Upcoming date tiles red; card actions row: **"💳 Pay Now"** (red-tinted), **"📅 Reschedule"** (indigo/purple-tinted), **"⊗ Cancel"** (red-tinted); chevron to expand.
- Empty states (49:58): My Purchases → centered bag icon tile + **"No purchases found"** / "Items you purchase will appear here." + "Browse Catalog" (red button).

### 11a. Pay for Appointment modal (50:00 – 50:45)
- Header: red card icon tile + **"Pay for Appointment"** / service name ("Service."), × close.
- "AMOUNT DUE" box: **"$120.00"** (big white) | right "Service." / "Full payment required".
- "How would you like to pay?" two option cards:
  - **"Pay Online"** + red "$120.00" / "Pay securely with card via Stripe" (red card icon).
  - **"Pay in Person (Cash)"** / "I will pay cash when I visit" (green cash icon; green-tinted on hover).
- Cash → success: green check ring, **"Cash Payment Noted!"**, "Please bring cash to your appointment. CarFix has been notified.", **"Done"** (red). Card then shows green pill "✓ Paid (Cash)" and "Pay Now" disappears (Reschedule + Cancel remain).
- Online (for "New Vehicle Test Drive", $20): loading → form: note "🛡 Payments secured by Stripe · SSL encrypted · Goes directly to CarFix"; "BILLING DETAILS" name "User One", "Address line 1 *", "City *" | "Postal code", country select "United States"; Stripe Payment Element (light-styled inputs here): "Card number" (placeholder "1234 1234 1234 1234", VISA/Mastercard/Amex logos), "Expiration date" "MM / YY", "Security code" "CVC", "Country" (India). Button **"💳 Pay $20.00 Online"** → "Processing…"; "← Back". After success card shows green "✓ Paid".

### 11b. Reschedule (inline panel) (50:48 – 51:08)
- Clicking "Reschedule" expands an inline indigo-tinted panel inside the card (Pay/Reschedule buttons hide; "Cancel" stays): heading "📅 Choose a new date & time" (indigo), "DATE" native date input ("09/10/2026"), "AVAILABLE SLOTS" (spinner "Loading slots…" then 4-column grid of indigo slot buttons 9:00 AM … 5:00 PM in 30-min steps; selected = solid indigo), button **"📅 Confirm Reschedule"** (indigo, full width) + "Discard" (ghost). Note: "Status resets to Pending — the business will re-approve your new time." Submitting → "Rescheduling…".
- Result: card now "Oct 9" tile (amber), pill "⊙ Pending" (amber) + "✓ Paid (Cash)", "9:30 AM · Friday, October 9, 2026".

### 11c. Cancel (inline confirm) (51:15 – 51:25)
- Clicking "Cancel" expands an inline red confirm box: "⚠ Cancel this appointment?" (red) / "This cannot be undone. You'll receive a confirmation email." with **"Cancel Appointment"** (red full width → "Cancelling…") + "Keep It".
- Inline confirm exact labels: "⚠ Cancel this appointment?" / "This cannot be undone. You'll receive a confirmation email." / button **"⊗ Yes, Cancel"** (solid red, full width; → "Cancelling…") + "Keep It" (ghost, right).
- Result: "UPCOMING · 3" and a "HISTORY · 1" section below containing the cancelled card (pill "⊗ Cancelled").

### 11d. Emails after pay/reschedule/cancel (51:36, inbox list only — not opened)
- Sender "onboarding" for all app emails. New subjects (newest first):
  - "[Cancellation] User One cancelled their test drive — Tue, Oct 6, 11:00 AM" ("Test Drive Cancelled CarFix User…") — to business owner.
  - "[CallFlow AI] Test Drive Rescheduled — User One" ("Test Drive Update CarFix — CallFlow AI Client User One 12334…") — to business owner.
  - "Test Drive Rescheduled — CarFix" ("📅 Test Drive Rescheduled CarFix Hi User One, Your test drive has been res…") — to client.
  - "Confirm your email address" from "Supabase Auth".
- No distinct email seen for the cash/online appointment payment in this list (may exist further down / owner-side).

### 11e. Second support ticket (51:40 – 51:55)
- Support page for User One: "+ New" → "New Support Request" input typed "@theblockchaincoders" → Create → ticket "@theblockchaincoders" (open, 10/5/2026). Conversation header "@theblockchaincoders" / "Opened 10/5/2026"; message sent: "Want to test this feature that I'm creating in a support toolkit to see every single thing is working fine." (red bubble right).

### 11f. Deposit + schedule as User One (52:10 – 53:45)
- Browse Catalog → `/catalog` ("Loading items…" skeleton) → Wheel Alignment & Balancing → **Book & Pay Deposit**: here "Full name *" was EMPTY (placeholder) while email "indianblockchaincoders@gmail.com" prefilled; phone typed. "Continue to Payment →" → loading text **"Preparing secure checkout…"** (spinner) → billing + card form (same as §8a) → "Pay Deposit · $50.00" → "Processing…".
- **Schedule an Appointment** as User One: name "User One", email prefilled, phone typed; PREFERRED DATE initially empty ("dd/mm/yyyy"); time grid appears only after a date is chosen. For 15/10/2026 the **12:30 PM slot is missing** (already booked by CarFix in §8b) → slots shown: 9:00, 9:30, 10:00, 10:30, 11:00, 11:30, 12:00 PM, 1:00, 1:30, 2:00, 2:30, 3:00, 3:30, 4:00, 4:30, 5:00, 5:30 PM. Picked 1:00 PM → "Scheduling…".
- Result in portal (54:09): new top card "OCT 15 · General Appointment · 1:00 PM · Thursday, October 15, 2026 · Confirmed" with Pay Now / Reschedule / Cancel. (Scheduling from item page creates a "General Appointment".)

## 12. Client → business ("Activate Now") (53:50 – 54:40)

1. From `/catalog` the client clicks **"Agent Login"** (→ `/dashboard`) before activation (53:58): dashboard opens in a generic empty state — top-right user chip shows **"My Business"**, sidebar has NO tenant/plan card, nav uses default terms ("Appointments", "Clients"), and the Overview shows the onboarding hero (below). Presenter returns via top-bar "Client Portal" (→ `/portal/appointments`).
2. In the portal banner clicks **"→ Activate Now"** → button shows spinner **"Setting up…"** (54:18) → redirects to `/dashboard`.
3. New business dashboard (54:22+): sidebar tenant card "US" avatar + **"User One"** + plan pill **"FREE"** + red dot + pulse icon; nav: OPERATIONS Overview, Analytics, Catalog, Storefront, Orders, Call Log, Leads, Appointments, Schedule, Clients; TOOLS AI Agents, Services, Knowledge, Widget, Website; ACCOUNT Plan, Notifications…; Sign Out. Top bar: "Overview" / "Business performance at a glance", "Client Portal" pill, search "Search… ⌘K", bell, user chip "US User One ˅".
4. Portal afterwards (54:29) shows the **"Agent Dashboard"** card in the sidebar and the activation banner is gone.

### 12a. Empty-business Overview (onboarding state)
- Hero card (dark with green→red diagonal gradient glow): green-outlined building icon tile; pill "● SETUP REQUIRED" (green); **"Welcome to CallFlow AI"**; text "Your business details are missing. Start by adding your phone number, email address and address in Settings — then you're a few steps away from an AI receptionist that answers calls 24/7 and books appointments automatically." Right: **"→ Complete Business Details"** (dark red button).
- "Complete these steps to go live" + right "0 / 4 complete".
- 4 step cards (each: tinted icon tile, faded big step number "01"–"04" top-right, coloured "STEP 0X" label, title, description, coloured link):
  - STEP 01 (green, building icon) **Complete Your Business Details** — "Your business details are missing: phone number, email address, address. Add them in Settings so the AI and your customers have the right contact information." → "Go to Settings ›".
  - STEP 02 (red, cube icon) **Add Your Catalog Items** — "Upload your available catalog items with photos, pricing, and features. The AI uses this data to answer client enquiries accurately." → "Add Catalog Items ›" (`/dashboard/catalog`).
  - STEP 03 (purple, mic icon) **Create an AI Voice Agent** — "Choose a voice, personality, and greeting. Assign it to a specific catalog item or set it up as your general receptionist." → "Create Agent ›" (`/dashboard/agents`). Hovered card gets purple border.
  - STEP 04 (orange, </> icon) **Embed on Your Website** — "Copy one script tag and paste it on your site. Clients can call your AI instantly, 24/7." → "Get Embed Code ›".
- "WHAT YOU GET AFTER SETUP" (red label) row of 4 mini cards: "Live Catalog Items" / "AI answers questions from your real catalog" (red cube); "Auto Bookings" / "Clients schedule while they talk" (orange calendar); "Full Transcripts" / "Every call logged & searchable" (purple chat); "Live Analytics" / "Tracks calls, leads & conversions" (red trend).
- Segment ends at 54:40 on this screen; the Settings setup (business name/industry/timezone/Stripe) is after this range.

## Connections

- Business top-bar "Client Portal" / Settings "Open Portal" → `/portal/appointments` (same Supabase user has agent + client roles). Portal sidebar "Agent Dashboard" card (only if the email owns a business) → `/dashboard`. Public `/catalog` header "Agent Login" → `/dashboard`.
- Item page actions → portal: Book & Pay Deposit → My Bookings (+ "New Booking Deposit"/"Booking Deposit Confirmed" emails, business Notifications); Schedule → My Appointments (+ business Schedule/Recent Bookings, "New Test Drive — X on date" owner email, "Test Drive Confirmed" client email); Ask a Question → My Inquiries (business reply shown as "REPLY FROM CARFIX"); purchases (business Orders + order status/tracking updates) → My Purchases timeline (Shipped with note/location, Delivered).
- Support tickets created in portal → business Support page (04 §9); attachments uploaded (file chip).
- Website widget / voice bookings are stored by customer email; when that email later registers a client account (`/portal/register` → Supabase confirm email → `/portal/login`), all past bookings appear in My Appointments. Booking confirmation email has "View in Client Portal →" (`/portal`, redirects to `/portal/login?redirect=%2Fportal` if signed out).
- Portal appointment actions: Pay Now (cash → "Paid (Cash)"; online via tenant Stripe keys from Settings › Stripe Payments → "Paid"); Reschedule → status Pending + emails to client & owner; Cancel → History "Cancelled" + "[Cancellation]" owner email. Booked slots are removed from availability for other clients; slot ranges follow Business Hours.
- Client "Activate Now" creates a tenant for the same email (FREE plan, name = client's full name), switches to `/dashboard` onboarding state; after that the portal shows the Agent Dashboard switcher.
- Business Customers page counts "PORTAL ACCOUNTS" and shows a "Portal Account" badge for customers who have registered.

## Open questions / unreadable

- Portal routes for Bookings/Appointments inferred (`/portal/bookings`) — only `/portal/appointments`, `/portal/purchases`, `/portal/inquiries`, `/portal/support`, `/portal/login`, `/portal/register` were seen in URL/status bar.
- Deposit "Ask a Question" modal submit button label before click ("Send Inquiry"?) — only "Sending…" captured. Pay Online success screen (after "Processing…") was not captured (jump cut); card then shows "✓ Paid".
- At 53:58 `/dashboard` for a client WITHOUT a business rendered the onboarding view with chip "My Business" — unclear if that auto-created a tenant or is just an empty shell; the portal still showed "Activate Now" afterwards, and "Activate Now" ("Setting up…") produced the "User One / FREE" tenant.
- My Bookings PRICE shows item price ($500) rather than the deposit amount — possibly a bug in the original.
- The Stripe Payment Element appears dark-themed in the deposit modal but light/white inputs in the "Pay for Appointment" modal (both inside dark modals).
- Emails for reschedule/cancel/cash payment were only seen as inbox subjects; bodies not opened in this range.
- Deposit flow for User One: success screen and resulting My Bookings entry not captured.
- "Schedule an Appointment" success for User One not captured (Scheduling… → later portal list shows it).
- Settings setup for the new business (name, email, industry e.g. Healthcare, timezone, hours, Stripe keys) is NOT in 42:00–54:40; it starts after 54:40.
- Screenshot capture was flaky (timeouts); sampling was every ~6–10 s with denser sampling at transitions; brief states between samples may be missing.
