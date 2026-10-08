# Segment 02 — Sign in, Dashboard Overview, Analytics, Catalog (10:00 – 20:00)

Source: https://www.youtube.com/watch?v=f61j4ExLAPs — frames read via a canvas overlay at native 1728x1080 (quadrant crops for small text).
Naming follows segment 01 (`01-live-call-and-landing.md`). The video in this range shows only the app viewport (no browser chrome); link-hover URLs appear in the bottom-left status bubble (e.g. `localhost:3000/dashboard/leads`).

IMPORTANT data note: this part of the recording was made on an EARLIER state of the CarFix tenant than the 4:12 shots in segment 01 — plan badge shows **FREE** (not PRO), 3 catalog items (not 5), 2 conversations, 5 notifications, "1 AGENT LIVE". Do not treat the numbers as contradictory; they are just a different point in time.

## 1. Login page `/login` — sign-in flow (10:00 – 10:30)

Same page as segment 01 §6 (split screen, left marketing panel with green→red bottom glow; right "Welcome back" card with red top border). New details:
- **10:00–10:13** — Email field prefilled by browser autofill with a *client* email "daulat0092@gmail.com" and masked password. Presenter explains the two audiences: business owners sign in here; customers use "Client Portal" (blue-tinted button, home icon) under "LOOKING FOR:"; new businesses use "Create Account" (red-tinted button, dark-red text). Neither button is clicked in this segment.
- **10:15–10:18** — presenter clears the email and types the business email "theblockchaincoders@gmail.com". Focused input state: dark-red/crimson 1px border + slight red glow ring; unfocused inputs are slate-blue-grey filled (#1f2433-ish), rounded ~8px.
- Password input: dots + eye icon (show/hide toggle) at right inside the field.
- **10:25** — "Sign In" clicked → loading state: button dims (lower opacity), label "Sign In" with a small spinner icon replacing the arrow; inputs become disabled/dim. Button style: full width, horizontal gradient crimson (#b91c1c) → near-black red (#3b0a0a), white text "→ Sign In".
- **~10:30** — redirect to `/dashboard` (Overview).
- There is no "Forgot password" link and no "Remember me" checkbox visible on the card. No social login buttons.

## 2. Business Dashboard — Overview `/dashboard` (10:31 – 11:56)

Overall shell (dark theme, same as segment 01 §2b). Details observed at native res:

### 2a. Sidebar (~245px at 1728 width)
- Brand row: red rounded-square tile (building/office icon, white) + "Call**Flow** AI" ("Call" white, "Flow" red, "AI" white, bold ~18px) and below it a letter-spaced uppercase caption "AI PLATFORM" (grey). Faint decorative "circuit / skyline" line pattern behind the brand row (very low opacity).
- Business card (rounded 12px, slightly lighter bg, 1px border): red gradient rounded-square avatar "CA" (initials of CarFix), name "CarFix" (white, semibold), plan pill "FREE" (grey outline pill, small caps) + small red status dot; right side a red "activity/pulse" (heartbeat line) icon. (In segment 01 the pill said "PRO".)
- Group label "OPERATIONS" (tiny uppercase, letter-spaced, grey). Items (lucide outline icons + label, ~15px): Overview (layout-grid icon), Analytics (bar-chart icon), Catalog (box/package icon), Storefront (store icon), Orders (shopping-bag icon), Call Log (message-square icon), Leads (user-plus icon), Test Drives (calendar icon, with a ">" chevron on the right = collapsible/sub-items), Schedule (calendar icon), Customers (users icon).
- Group "TOOLS": AI Agents (bot icon), Services (clipboard icon), Knowledge (help-circle icon), Widget (code `</>` icon), Website (globe icon).
- (ACCOUNT group not visible at this scroll position; sidebar scrolls.) Footer: thin divider, "Sign Out" (log-out icon).
- Active item style: dark-red translucent fill (rounded 10px), 1px subtle red border, a 3px bright red vertical bar on the far left edge of the sidebar, white label. Hover: label brightens; Catalog row showed a ">" chevron appear on hover at 12:15.
- Sidebar background: near-black at top fading into a strong dark-red/maroon gradient towards the bottom.

### 2b. Top bar (height ~64px, bottom border)
- Left: page icon tile (small rounded square with a coloured emoji-ish icon: building for Overview, bar-chart for Analytics, cardboard box for Catalog) + title (white, bold ~17px) + subtitle (grey ~13px). Overview: "Overview" / "Business performance at a glance". Analytics: "Analytics" / "Performance insights & trends". Catalog: "Catalog" / "Manage your catalog items".
- Right cluster: "Client Portal" button (blue-tinted bg #0c2a4a-ish, blue border, blue text, home icon) → switches to customer portal view; search pill "Search..." with magnifier and "⌘K" key chip; bell icon with red count badge "5"; account button (dark-red gradient pill with red glow border): circle avatar "CA" (brown/red) + "CarFix" + chevron-down (account menu).

### 2c. Loading state (10:40 / 11:10, after clicking Overview)
Four skeleton KPI cards (rounded rectangles with faint shimmer bars) — page content otherwise blank while data loads.

### 2d. Greeting row
- Left: red gradient icon tile (building icon, 44px) + "Good afternoon" (white bold ~20px; time-of-day greeting) + business name "CarFix" (grey) below.
- Pill next to it: dark-red tinted, red border, red dot + "1 AGENT LIVE" (uppercase, letter-spaced, red text).
- Far right: "Refresh" button (red text, refresh-cw icon, dark-red tinted bg, subtle border).

### 2e. KPI cards (5 across, equal width; each: 3px coloured top border with gradient, icon tile top-left, big number bold ~30px white, label grey ~14px)
1. **3** — "Catalog Items" — red top border, red cube/box icon in red-tinted tile.
2. **2** — "Total Conversations" — top border red→green gradient, green message-square icon.
3. **2** — "Bookings" — orange top border, orange calendar icon.
4. **100%** — "Conversion Rate" — red→green gradient top, green trending-up icon.
5. **0:00** — "Avg. Call Duration" — purple top border, purple clock icon (0:00 because no voice calls yet — conversations were from text/booking).

### 2f. Conversation Trend card (~2/3 width)
- Header: red icon tile (activity/pulse line icon) + "Conversation Trend" (white bold) / "Last 14 days · calls & bookings" (grey).
- Line chart (Recharts style): y-axis 0–4 (ticks 0,1,2,3,4), x-axis daily labels "Sep 22, Sep 23 … Oct 4, Oct 5". Bookings line orange, flat at 0 then rising to 2 at Oct 5, with soft orange gradient fill under the spike; Calls line red (flat at 0, mostly hidden). Legend bottom-left: red dash "Calls", orange dash "Bookings".

### 2g. Today's Activity card (~1/3 width)
Header: red lightning (zap) icon tile + "Today's Activity". Rows separated by faint dividers, each with a small tinted icon tile + grey label + right-aligned coloured bold number:
- Today's Calls — 2 (red, message-square icon)
- This Week — 2 (purple, activity icon)
- Callbacks Requested — 0 (orange, phone-callback icon)
- Active Agents — 1 (red, bot icon)
- Available Items — 3 (red, cube icon)

### 2h. Catalog Items card (full width)
- Header: red cube icon tile + "Catalog Items" / "3 total · 3 active"; right "→ Manage" button (red gradient filled, white text) → navigates to `/dashboard/catalog`.
- Horizontal row of item cards (~300px wide each, rounded 14px, image on top ~140px tall, object-cover): badges overlay — top-left amber pill "Featured" (dark text), top-right red pill "Active" (white text). Below image: title (white semibold) and price (red bold).
  - "Car Battery" — $400 (image: engine parts / carburettor on white)
  - "All-Season Car Tyres" — $99 (image: hand holding red OBD scanner over engine) — note image doesn't match title
  - "Premium Car Engine Oil" — $50 (image: Hankook tyre close-up)
  (Images and titles seem mismatched in the demo data.)

### 2i. Recent Bookings card (full width) (~11:44)
- Header: red calendar icon tile + "Recent Bookings"; right "→ View All" (red text button, dark-red tinted).
- Rows: red gradient rounded-square avatar with 2-letter initials; name (white) and phone (grey) beneath, optional " · Budget: 5000"; right side date-time (grey) and status pill.
  - CA "CarFix" — 1234567898 — "Oct 14, 2026 12:30 PM" — pill "● confirmed"
  - US "User One" — 1234567898 · Budget: 5000 — "Oct 6, 2026 9:30 AM" — "● confirmed"
- Status pill style: white 1.5px outline, rounded-full, small white dot + lowercase "confirmed".

### 2j. AI Agents card (full width, faint red border)
- Header: red bot icon tile + "AI Agents" / "1 of 1 active"; right "→ Manage" (red text button).
- Agent tile (~420px, rounded, dark-red tint bg, red border): bot icon tile + "Rex – Sales Coordinator" (white semibold) + green dot "Live · Answering calls" (grey) + ">" chevron at right (links to agent detail / AI Agents page).

## 3. Analytics page `/dashboard/analytics` (11:56 – 12:13)
- Clicking "Analytics" shows the same 4-card skeleton loading state, then:
- **KPI cards** (4 across, same style as Overview): "2" Total Conversations (red top border, red message icon); "2" Appointments Booked (green top border, green calendar icon); "100%" Conversion Rate (purple top border, purple trending-up); "0:00" Avg. Call Duration (orange top border, orange clock).
- **30-Day Trend** card (~2/3): red activity icon + "30-Day Trend". Line chart y 0–4, x labels every 5 days "Sep 6, Sep 11, Sep 16, Sep 21, Sep 26, Oct 1"; purple dashed/solid line (Appointments) overlapping red (Conversations), spike at the end. Hover tooltip (no box, floating text): date "Sep 15", "Conversations : 0" (red), "Appointments : 0" (purple); vertical white cursor line + white-ringed dot on the line.
- **Outcome Split** card (~1/3): "Outcome Split" title; donut chart (thick ring, dark red #8b1a1a, thin white separators) entirely "Appointments Booked"; legend under it: red dot "Appointments Booked" (red text).
- **This Week — Daily Breakdown** card (full width): red calendar icon + title. Grouped bar chart, y ticks 0, 2, 5; x Mon…Sun; Mon has red bar (Conversations = 2) and purple bar (Appointments = 2) with rounded tops. Legend centred under: "● Conversations" (red), "● Appointments" (purple).
- **Summary tiles** (4 across, each with a thick red left border/rounded left edge, dark bg): "TODAY" 2 with green sub-text "2 booked"; "THIS WEEK" 2 "2 booked"; "THIS MONTH" 2; "CALLBACK REQUESTS" 0. Labels uppercase grey, letter-spaced; numbers white bold ~28px.

## 4. Catalog page `/dashboard/catalog` (12:13 onward)

### 4a. List view (12:20)
- Top stats strip (4 columns, no card borders, separated by faint vertical dividers): "TOTAL ITEMS" **3** (red), "ACTIVE" **3** (red), "INACTIVE" **0** (orange), "STOREFRONT ENABLED" **3** (purple). Labels uppercase letter-spaced grey ~12px, numbers bold ~26px.
- Main card (rounded 16px, faint red border): header red grid icon tile + "Catalog" / "3 items · 3 on storefront". Right: "Import Excel" (red-tinted ghost button with file-spreadsheet icon, red text) and "+ Add Item" (red gradient filled, white text, glow).
- Filter row: search input "Search title, category or description..." (magnifier, wide ~55%), "Filter by category..." input (tag icon), select "All Types" (chevron), select "All Statuses" (chevron).
- Item rows (no table header; each row ~108px):
  - Left: 64px rounded-square thumbnail (cover image).
  - Middle: title (NOTE: in the video the title text is almost invisible — very dark text on dark bg, likely a light-theme colour leaking) followed by a type pill: "Product" (orange-tinted pill, orange text) or "Service" (red-tinted pill, red text); line 2: tag icon + category in muted green-grey ("Brakes & Tires", "Oil Change & Lube"); line 3: "Added Oct 5, 2026" (grey).
  - Right: price red bold ("$400", "$99", "$50") with status pill below ("Active", red-tinted); then a toggle icon labelled "STOREFRONT" (red toggle-right icon + tiny uppercase red caption = storefront visibility switch); then three icon buttons (red-tinted squares): external-link (open public item page), pencil (edit), trash (delete).
  - Rows: Product · Brakes & Tires · $400; Service · Oil Change & Lube · $99; Service · Oil Change & Lube · $50.

### 4b. Filters (12:34 – 12:46)
- "All Types" is a native `<select>` (OS-style dropdown with blue highlight + checkmark). Options: **All Types, Service, Product, Listing**. Choosing "Service" → list shows only Service rows; choosing "Product" → 1 row. The stats strip and the card subtitle update to the filtered set (e.g. "2 items · 2 on storefront", STOREFRONT ENABLED 2 / 1). While refetching, the list area is briefly empty (no spinner).
- Focused select/input gets a red 1.5px border + glow.
- "All Statuses" select (options not opened on camera; presumably All Statuses / Active / Inactive / Sold / Completed — matches status values below).
- "Filter by category..." is a free-text input (tag icon); focus state shown, nothing typed.

### 4c. Import Excel modal (12:47 – 13:10)
Clicking "Import Excel" opens a centred modal (~620px wide, dark #121216, rounded 16px, thin top border gradient red→green, dimmed/blurred backdrop):
- Title "Import Catalog from Excel" + "×" close (top-right).
- **Step 1 box** (red-tinted rounded box): red file icon tile; bold "Step 1 — Download the template & fill it in"; grey "Each row = one catalog item. Use semicolons to separate features. Not sure about the format?" + red underlined link "View example". Right: red filled button "⬇ Template" (downloads the .xlsx template).
- **Column reference grid** (2 columns; column name in red monospace, description grey):
  - `title` with red "REQ" badge — "Name of the item (required)"
  - `description` — "Short description"
  - `category` — "e.g. Electronics, Consulting"
  - `item_type` — "service · product · listing"
  - `price` — "Number, e.g. 99.99"
  - `price_type` — "fixed · starting_at · range · call_for_price"
  - `features` — "Semicolon-separated, e.g. Fast; Reliable"
  - `status` — "active · inactive · sold · completed"
  - `storefront_enabled` — "true or false"
  - `address / city / state / zip` — "Location (optional)"
- **Step 2 dropzone** (thin red border box): red upload icon tile, "Step 2 — Upload your filled file", grey "Drag & drop or click · .xlsx, .xls, or .csv".
- No file was uploaded at this point — modal closed at ~13:10 (bulk import happens later, see §4h).

### 4d. "Example Excel Format" modal (12:52 – 13:05) — opened by "View example"
Light-theme modal on top (white body, ~800px):
- Header: dark-red gradient band with eye icon tile, "Example Excel Format", sub "Row 1 = column headers (bold) · Rows 2+ = your data"; round "×" close.
- Spreadsheet-like table (navy #1e2a44 header row, white bold header text; row-number gutter 2/3/4; horizontally scrollable, red scrollbar). Full column order:
  `title | description | category | item_type | price | price_type | address | city | state | zip | features | status | storefront_enabled`
  - Row 2: Premium Consultation | One-hour strategy session with senior expert | Consulting | service | 250 | fixed | 123 Main St | New York | NY | 10001 | Video call available; Report included | active | true
  - Row 3: Wireless Headphones Pro | Noise-cancelling, 30hr battery life | Electronics | product | 149 | fixed | — | — | — | — | Bluetooth 5.0; USB-C charging; Foldable | active | true
  - Row 4: Downtown Office Space | 1,200 sqft open-plan office, 6th floor | Commercial | listing | 3500 | starting_at | 88 Park Ave | Austin | TX | 78701 | Parking included; 24/7 access; Kitchen | active | false
  - Title cells dark-red bold; enum values (item_type, price_type, status, storefront_enabled) purple; "—" for empty.
- Legend row (very faint text, coloured dots): dark-red "Required field — must not be empty"; purple "Enum field — must use one of the allowed values shown below"; black "Free text — any value"; grey "Optional — leave blank if not needed" (wording approximate, barely legible).
- Allowed-values cards (2-col grid, pale pink cards, dark-red monospace label, purple monospace chips):
  - item_type: service · product · listing
  - price_type: fixed · range · starting_at · call_for_price
  - status: active · inactive · sold · completed
  - storefront_enabled: true · false
  - features: "Free delivery; Gift wrap; 1-year warranty"
  - price: 99 · 149.99 · 0
- Footer buttons: "⬇ Download Template" (pink outlined) and "Got it — Close" (dark-red filled).

### 4e. Storefront toggle in list (13:20)
Clicking the STOREFRONT toggle on a row flips it instantly: off state = grey toggle-left icon + grey "STOREFRONT" caption; "STOREFRONT ENABLED" 3→2 and subtitle "3 items · 2 on storefront". Toggled back on by ~13:28.

### 4f. Item Detail page `/dashboard/catalog/{uuid}` (13:32 – 14:40)
Reached by clicking the row's pencil icon (tooltip "Edit") — URL e.g. `localhost:3000/dashboard/catalog/a7ceb29f-3663-4512-b759-aa31cebd45c3`. Shows a skeleton first.
- Top bar title "Item Detail" / "View and manage catalog item" (box icon).
- Breadcrumb row: "← Catalog" pill button + "/" + item title "Car Battery". Right: "✎ Edit" (dark outlined), status toggle button ("👁 Active", red-tinted; after click becomes "Inactive" with eye-off icon, grey), "🗑 Delete" (solid red).
- **Photo gallery**: large cover image left (~60%) with pills top-left "● Active" (white pill, red dot/text) and "★ Featured" (amber), bottom-left "Product" type pill (dark translucent, cube icon); hovering the cover shows a small zoom/expand icon bottom-right. Right: 2x2 grid of thumbnails (empty slots show an image-placeholder icon).
- Strip under gallery: "🖼 3 photos · First photo is the cover" + right "⬆ Add Photos" (outlined) and "🔍 View All".
- Main column cards:
  - Title card: "Car Battery" (large bold), tag icon + "Brakes & Tires"; right price "$400" (red, large) with "Fixed" under it.
  - "Description" card: paragraph ("Reliable automotive battery designed to provide consistent starting power…").
  - "Features & Highlights" card: red-tinted pills with circle-check icon (Navigation, Tow Package, Sunroof, Bluetooth, Third Row, Apple CarPlay…).
  - "Details" card: grid of small boxes with uppercase grey label + white value: BRAND "Coders", CONDITION "Used", PART NUMBER "23451", COMPATIBLE WITH "Engin" (type-specific "Additional Details").
  - Bottom banner (red-tinted, full width): check-circle icon, red bold "This item is active and visible to your AI agents", grey "When clients call, the AI will mention this item including its price and features."
- Right column cards:
  - "Status": vertical list of 4 radio-like rows — Active (selected: red tint bg, red dot, red text, check-circle at right), Inactive, Sold, Completed (grey dots). Then toggle row "Visible to AI Agent" (red switch) with sub "AI uses this item when answering client calls".
  - "Item Details": key/value rows — Type "Accessory / Part"; Category "Brakes & Tires"; Price Type "Fixed Price"; Storefront "Visible"; Created "Oct 5, 2026"; Item ID "a7ceb29f…" (green monospace + copy icon).
  - "AI Agent": "The dedicated AI agent that answers calls about this item"; agent tile (bot icon, "Rex – Sales Coordinator", green dot "Live · Handling calls", external-link icon).
- **Activate/Deactivate** (13:43–13:48): clicking the header "Active" button → toast bottom-right "✓ Item deactivated" (dark toast, green check, red bottom accent bar, × close); button becomes "Inactive", "Visible to AI Agent" switch turns off. Clicking again → toast "Item activated". (The Status list highlight did not visibly change.)

### 4g. Edit item modal "Edit: {title}" (13:55 – 14:30)
Opened by "Edit" on the detail page. Tall scrollable modal (~620px, dark, top gradient border red→green), "×" close. Fields in order:
1. **Photos** — grid of thumbnails (first has red "Cover" badge); last tile "⬆ Add" opens the OS file picker (multi-select images). Each uploaded file → toast "1 photo uploaded"; thumbnails appended (3 → 5 photos).
2. **Item Type** — select, value "Accessory / Part".
3. **Title \*** — text input "Car Battery" (red asterisk = required).
4. **Description** — textarea.
5. **Category** — text input "Brakes & Tires" + quick-pick chips (industry presets; selected chip solid red): New Vehicles, Used Vehicles, Certified Pre-Owned, Electric & Hybrid, Trucks & SUVs, Sedans, Sports Cars, Luxury, Fleet, Oil Change & Lube, Brakes & Tires, Body & Collision, Accessories.
6. **Price ($)** number input "400" | **Price Type** select "Fixed Price" (two columns).
7. **Status** — select "Active".
8. **Features & Highlights** — preset toggle chips (selected = solid red, unselected = dark grey): Carfax Certified, One Owner, No Accidents, Warranty Included, Low Mileage, Heated Seats, Backup Camera, Bluetooth, Sunroof, Navigation, Lane Assist, Apple CarPlay, Android Auto, All-Wheel Drive, Remote Start, Third Row, Tow Package, New Brakes, New Tires. Then "Add a custom feature..." input + "Add" button. Then the selected features as removable red-outline chips with "×" (in selection order): Navigation, Tow Package, Sunroof, Bluetooth, Third Row, Apple CarPlay, New Brakes, Lane Assist, Warranty Included; a custom chip "Car" was added.
9. **Additional Details** — header with "+ Add Field" (small red-tinted button, right). Key/value rows (two inputs + red remove icon): Brand | Coders; Condition | Used; Part Number | 23451; Compatible With | Engin.
10. **Item-Specific AI Agent** — select "Rex – Sales Coordinator".
11. Toggle row: **Featured** (red switch on), **Active (visible to AI)** (on), **Show on Storefront** (on).
12. Footer: "Cancel" (dark outlined) + "Save Changes" (red gradient filled).
- Save → modal closes, toast "Item updated"; detail page now shows "5 photos · First photo is the cover", 2x2 grid filled, and feature pills include New Brakes, Lane Assist, Warranty Included, Car.

### 4h. Create item page `/dashboard/catalog/new` (14:43 – 18:02)
Clicking "+ Add Item" navigates to a full page (not a modal). Top bar still "Item Detail"; breadcrumb "← Catalog / New Item". Two columns: form card (~65%) + "Tips" card (right, sticky).
- **Tips card** text: "Use **Vehicle Listing** for physical properties, rooms, or units for sale or rent." / "Use **Service / Repair** for time-based or skill-based offerings billed by session or job." / "Use **Accessory / Part** for physical or digital goods sold individually." / "The **Additional Details** section auto-fills fields relevant to your industry — customize as needed." / "Toggle **Active** to control whether your AI agent mentions this item during calls." (Copy is a generic template — mentions properties/rooms.)
- Form card title "Create Catalog Item". Fields in order:
  1. **Photos** — single dashed tile "⬆ Add Photo"; each upload (OS picker, one file at a time) appends a thumbnail, first gets "Cover" badge; toast "1 photo uploaded". A white placeholder tile shows while uploading.
  2. **Item Type** — native select, options (industry = auto dealership): **Vehicle Listing** (default), **Service / Repair**, **Accessory / Part**. (These map to generic item_type listing / service / product.)
  3. **Title \*** — placeholder "e.g. 2022 Honda Accord Sport — 28k Miles".
  4. **Description** — textarea, placeholder "Describe the vehicle or service, highlight key features and condition...".
  5. **Category** — input placeholder "e.g. Certified Pre-Owned, SUV" + the same 13 quick-pick chips (clicking a chip fills the input; selected chip solid red).
  6. **LOCATION** (small uppercase section label) — shown only for Vehicle Listing type: "Address" (placeholder "123 Main St"), then 3 columns "City" ("New York"), "State" ("NY"), "ZIP" ("10001"). Hidden for Service / Repair.
  7. **Price ($)** — number input placeholder "e.g. 24990" (spinner arrows) | **Price Type** select (value "Fixed Price"; other options per template: Range / Starting At / Call for Price — not opened on camera).
  8. **Status** — select "Active".
  9. **Features & Highlights** — same preset chips + custom feature input + "Add" + removable selected chips (demo selected almost all and added custom "Car", "Oil").
  10. **Additional Details** — pre-populated key rows with empty "Value" inputs, each with a red remove "×"; "+ Add Field" button. **Keys depend on Item Type**:
      - Vehicle Listing: Year, Make, Model, Trim, Mileage, Exterior Color, Interior Color, Transmission, Engine, Fuel Type, VIN, Stock #.
      - Service / Repair: Service Type, Estimated Time, Parts Included, Warranty on Work.
      - Accessory / Part (from the Car Battery edit): Brand, Condition, Part Number, Compatible With.
      - Empty state (imported item with no type defaults): tag icon, "No additional details yet", "Click "Add Field" to add key-value pairs relevant to your business".
  11. **Item-Specific AI Agent** — select: "No dedicated agent (use default)" (default) / "Rex – Sales Coordinator".
  12. Toggles: **Featured** (default off), **Active (visible to AI)** (default on), **Show on Storefront** (default on).
  13. **Deposit Amount ($)** — number input, placeholder "e.g. 100 — leave blank to disable deposits".
  14. Footer: "Cancel" + "Create Item" (red gradient).
- Demo values entered: Type Service / Repair; Title "Wheel Alignment & Balancing"; Description "Professional wheel alignment and balancing service designed to improve driving stability, handling, and tyre life. Technicians check the alignment of the wheels and balance them to help reduce uneven tyre wear, steering vibration, and instability while driving. Recommended for vehicles experiencing steering issues, uneven tyre wear, or vibration at higher speeds."; Category chip "Oil Change & Lube"; Price 500, Fixed Price; Status Active; Additional Details Service Type "Oil Change", Estimated Time "60 Minutes", Parts Included "Oil and 2 items", Warranty on Work "2 Months"; AI agent Rex; Featured on; Deposit 50. Briefly switched type to Vehicle Listing (showing LOCATION + vehicle detail keys) and back to Service / Repair.
- "Create Item" → redirects to the new item's detail page with toast "Item created" (badges Active + Featured, type pill "Service", "$500 Fixed", category Oil Change & Lube, 3 photos). This is the "$500 Wheel Alignment & Balancing, 60 minutes, 2-month warranty, deposit $50" item the AI quoted in segment 01.
- Back on Catalog list: TOTAL 4 / ACTIVE 4 / INACTIVE 0 / STOREFRONT ENABLED 4; new row at top ("Service · Oil Change & Lube · $500"). Default sort = newest first.

### 4i. Bulk import via Excel (18:20 – 18:50)
1. "Import Excel" → modal → "Template" button downloads `catalog_import_template.xlsx` (17.2 KB; Chrome download bubble).
2. Click Step-2 dropzone → OS file picker (Downloads) → select `catalog_import_template.xlsx` → Open. (The template itself contains a sample row.)
3. Modal switches to a **preview step**: green pill "✓ 1 rows ready to import"; table with red header labels (title column, Category, Type, Price, Status, Issues): "Premium Consultation Pack…" | Consulting | service | $250.00 | active | green check (no issues). Footer: "← Back" (text button) and "Import 1 Item" (red gradient; label pluralises by count).
4. Import → list now TOTAL 5 / ACTIVE 5 / STOREFRONT 5; new row at top: placeholder grid icon (no photo), "Service" pill, category "Consulting", $250, Active.
5. **Edit after import** (18:45 – 19:38): clicking the row's edit icon opens the detail page → Edit modal "Edit: Premium Consultation Package". Item Type shows "Service / Repair"; Title "Premium Consultation Package"; Description "One-hour strategy session with our expert team"; Category "Consulting"; Price 250 Fixed Price; Status Active; the template's features arrive as chips "Video call available", "Follow-up report included". Presenter uploads 2 photos, picks One Owner, Backup Camera, Bluetooth, Sunroof, All-Wheel Drive, Remote Start; Additional Details empty-state → "+ Add Field" adds a blank key/value row (typed key "New", value "Car"); toggles Featured on and **Active (visible to AI) off**; Deposit left blank; Save Changes.
6. Result detail page: header button shows "Inactive" (eye-off) and "Visible to AI Agent" off, yet the Status list still says "Active" and the catalog stats still count it as ACTIVE (5/0) — i.e. the AI-visibility flag (`is_active`/visible-to-AI) is separate from the `status` enum (active/inactive/sold/completed).

### 4j. End of segment (19:52 – 20:00)
Hover "Storefront" in sidebar (status bar `localhost:3000/dashboard/storefront`) → **Storefront Management** page: title "Storefront Management" / "Catalog items, inquiries, bookings, and orders from your storefront"; top bar "Storefront" / "Online inquiries, bookings & orders". "YOUR MARKETPLACE URL" bar (red-tinted, store icon) with value `http://localhost:3000/store/carfix-paqk` + "Open" (ghost) and "Copy Link" (red). Stat cards: TOTAL ITEMS 5, ACTIVE ON STOREFRONT 5, PENDING INQUIRIES 0, REVENUE $400. Tabs: Items (active) · Inquiries · Bookings · Orders. Items grid of image cards ("Active" orange badge top-left, external-link icon top-right, title, category with tag icon, red price). Covered in detail by the next segment.

## 5. Visual style summary (dashboard)
- Background near-black #0b0b0f; cards #131318 with 1px #1f1f26 borders, radius 14–16px; primary crimson #dc2626 / dark red #991b1b; gradients crimson→#7f1d1d on primary buttons with soft red glow.
- Secondary accent colours used for metrics: green #22c55e, orange #f97316, purple #a855f7, blue (Client Portal) #3b82f6, amber (Featured) #f59e0b.
- Typography: Inter-like sans; headings bold white; labels small uppercase letter-spaced grey (#6b7280); numbers bold. Monospace for IDs/column names.
- Toasts: bottom-right dark card, green check icon, message, "×", red progress/accent line at bottom.
- Modals: dark card with a thin red→green gradient line at the top edge, backdrop blurred/dimmed.
- Selects are native `<select>` elements (OS dropdown rendering).

## Connections
- **Login** → business owner dashboard (`/dashboard`); "Client Portal" → customer portal; "Create Account" → sign-up (not shown here).
- **Overview** cards link out: Catalog Items "Manage" → `/dashboard/catalog`; Recent Bookings "View All" → bookings/Test Drives/Schedule; AI Agents "Manage" and agent tile → `/dashboard/agents` (AI Agents page); KPIs derive from conversations (Call Log), bookings, catalog, agents.
- **Catalog item fields feed the AI agent**: only items with "Active (visible to AI)" on are mentioned on calls (banner "This item is active and visible to your AI agents… the AI will mention this item including its price and features"). Price, price type, features, Additional Details (e.g. Estimated Time, Warranty on Work) are what the agent quoted in segment 01's calls.
- **Item-Specific AI Agent** select binds an item to an agent (AI Agents page); detail page "AI Agent" card links to it. Default = business default agent.
- **Show on Storefront / STOREFRONT toggle** controls visibility on the public storefront `/store/{slug}` (e.g. `carfix-paqk`) and the public catalog item page (segment 01 §4, "← Back to Catalog"); list row external-link icon opens that public page.
- **Featured** → "Featured" badge on Overview catalog strip, storefront, public item page.
- **Deposit Amount** → "Book & Pay Deposit · $X" button on the public item page (Stripe); blank disables deposits. Storefront "Revenue" card sums deposits/orders.
- **Status** (active/inactive/sold/completed) → catalog stats ACTIVE/INACTIVE; "Available Items" on Overview.
- Industry setting (auto dealership) drives Item Type labels, category chips, feature chips and Additional Details defaults.
- Storefront page tabs Inquiries / Bookings / Orders connect to "Ask a Question", "Schedule", "Book & Pay Deposit" on the public pages.

## Open questions / unreadable
- Sign-up / Create Account and Client Portal login flows are not shown in this range (only mentioned).
- Account menu dropdown (CarFix pill), notification bell panel, ⌘K search and Client Portal switch were not opened.
- "All Statuses" and "Price Type" dropdown options were never opened (assumed from the import docs: fixed / range / starting_at / call_for_price; labels likely "Fixed Price", "Price Range", "Starting At", "Call for Price"). When "range" is chosen the form presumably shows min/max price inputs — not shown.
- Catalog row titles render nearly invisible (dark text on dark) in the video — likely a styling bug; the actual title text is only readable on detail pages.
- Delete confirmation (trash icon / Delete button) was never clicked.
- "View All" photos lightbox and "Add Photos" on the detail page were not opened.
- The Excel legend row text in the example modal is very faint; wording is approximate.
- The template's sample row title appears as "Premium Consultation Package" (preview truncated "…ium Consultation Pack…"), whereas the example modal shows "Premium Consultation"; description differs too ("One-hour strategy session with our expert team").
- Overview Recent Bookings/AI Agents sections were only partially readable at the bottom edge; Overview numbers differ from segment 01 because recording time differs.
- ACCOUNT sidebar group (Plan, Notifications, Support, Settings) not visible in this segment due to sidebar height.
