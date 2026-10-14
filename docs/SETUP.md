# Frontdesk Booking MVP

## What Is Implemented

- Next.js 15.5.24 / React 18 / TypeScript dashboard, local fonts, responsive layouts.
- Fictional salon demo at `/demo`, isolated to session storage in the current tab.
- Supabase email/password sign-in, signup, confirmation redirect, password reset, and sign-out.
- Owner onboarding, business details, currency, supported time zone, and seven-day opening hours.
- Services with duration, price, active/inactive state, and editing.
- Appointment creation, customer search, date/status filtering, details, cancellation confirmation, and completion after the booked end time.
- Customer history derived from appointment records, grouped by the entered phone number.
- PostgreSQL row-level security, same-business service references, and overlap prevention.

This is a local development milestone, not a production-ready voice receptionist.
There are no AI, speech, telephony, billing, reminders, public customer portals,
staff calendars, or third-party calendar integrations. No external project was
created, no real credentials were used, and no real calls or emails were sent.
The existing payment/voice-related starter dependencies are not connected.

## Local Preview

Use Node.js 22.18+ or Node.js 24 LTS. The unit tests use Node's built-in TypeScript
stripping; older runtimes supported by Next.js itself may not run these tests.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 5196
```

Open http://127.0.0.1:5196/demo. Use a different unused port if necessary.
The home route goes to the demo when the two Supabase settings are absent. With
those settings present it goes to `/dashboard`, which requires a valid session
before fetching business data. The static dashboard shell is not confidential;
data authorization is enforced by database RLS, not by hiding a page in the UI.

The demo uses fictional customers and reserved example phone numbers. It does not
write to Supabase, and never serves as a fallback when a live save fails. Demo
changes are stored under `frontdesk-demo-v1` in session storage, not shared between
accounts or synchronized between tabs. They are not durable business records.
Reset demo replaces only that tab's fictional dataset. Browser storage must be enabled.

## Local Database and AI Receptionist

The clone runs entirely on this computer: Postgres in Docker, this Next.js app,
and the Python voice receptionist (sibling folder `AIReceptionist`) sharing the
same database. Schema: `db/schema.sql` (v2, ~30 tables, see docs/APP_SPEC.md §7).

1. `docker compose up -d` — the schema loads on the first start of an empty volume.
   After changing `db/schema.sql`, recreate it with `docker compose down -v` (deletes all data).
2. Copy `.env.example` to `.env.development.local` (`DATABASE_URL`, `ADMIN_EMAILS`), then
   `npm run dev -- --hostname 127.0.0.1 --port 5196`.
3. Sign up at `/signup` (business name, email, password, industry). Emails listed in
   `ADMIN_EMAILS` can also open `/admin`.
4. Voice receptionist: in `AIReceptionist/.env` set `DATABASE_URL`; the business needs
   an active AI agent. It books into `appointments`, saves messages as `leads`, and logs
   calls (with transcript) in `conversations`.

### Browser voice calls (all free and local)

Browser → LiveKit (Docker, `--dev` keys `devkey`/`secret`) → Python receptionist worker.
The app mints a token whose room config dispatches agent `receptionist` with metadata
`{business_id, agent_id, channel: 'web', source}`, so one worker serves every business.

- `docker compose up -d` also starts `frontdesk-livekit` on `ws://127.0.0.1:7880`
  (use `127.0.0.1`, not `localhost`: `localhost` resolves to IPv6 and times out).
- `.env.development.local`: `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`,
  `RECEPTIONIST_AGENT_NAME=receptionist`, and `NEXT_PUBLIC_DEMO_BUSINESS_ID` for the landing demo.
- `AIReceptionist/.env`: `VOICE_PROVIDER=pipeline`, `STT_PROVIDER=whisper`, `WHISPER_MODEL=base`,
  `TTS_PROVIDER=piper`, `LLM_MODEL=gemini-3.5-flash-lite`, `GOOGLE_API_KEY`, the same LiveKit
  URL/keys, `NOISE_CANCELLATION=off`, `WORKER_IGNORE_LOAD=1`.
- Piper voices: `python -m piper.download_voices --data-dir voices en_US-lessac-medium en_US-ryan-medium`
  (run in `AIReceptionist`; the folder is git-ignored).
- Start the worker: `.venv/Scripts/python.exe scripts/dev_worker.py`.

Free-tier notes learned while testing:
- Gemini TTS allows only ~10 requests a day, so speech uses local Piper.
- Use a concrete Gemini model id: the LiveKit plugin only keeps "thought signatures" for
  names containing `gemini-3`/`gemini-2.5`; `-latest` aliases fail after the first tool call.
- Whisper `small` needs more free RAM than this laptop usually has; `base` loads reliably.
- On a busy laptop the worker's reported CPU load can make LiveKit refuse jobs
  ("no servers available"); `WORKER_IGNORE_LOAD=1` reports zero load. If dispatch still
  fails after many worker restarts, `docker restart frontdesk-livekit`.
- When the agent asks to book, the browser gets a `confirm_booking` RPC; the widget shows
  the confirm form and the booking is saved only after the caller confirms.

### Emails and notifications

- `docker compose up -d` also starts **Mailpit** (`frontdesk-mail`): every email the app
  sends lands in a local inbox at http://127.0.0.1:8025 — nothing reaches real people.
  `.env.development.local`: `SMTP_URL=smtp://127.0.0.1:1025`, `APP_URL`. Without
  `SMTP_URL` emails are skipped (bookings still work).
- All appointment side effects live in `src/lib/events.ts` (notification + customer/owner
  emails, APP_SPEC §5–6): booked, completed, cancelled, rescheduled, cash paid.
- Voice bookings: after saving, the Python worker calls `POST /api/internal/events` with the
  shared secret (`INTERNAL_API_SECRET` here = `FRONTDESK_INTERNAL_SECRET` in
  `AIReceptionist/.env`, plus `FRONTDESK_URL`). If the app is unreachable the worker writes a
  plain notification itself and no emails are sent.
- Call sentiment: when a voice call ends the worker asks Gemini for one word
  (positive / neutral / negative) — one request per call; `CALL_SENTIMENT=off` disables it.

### Plans and admin

- Plans: Free (1 agent, 5 bookings total), Pro ETB 1,500 (10 agents, 99 bookings per 30-day
  period), Business ETB 5,000 (unlimited); prices in `src/constants/index.ts`. The booking limit is the database trigger
  `enforce_booking_limit`, so the widget, voice agent, dashboard and portal all obey it.
  Upgrades are paid on the platform Chapa account (`CHAPA_SECRET_KEY`), or free with
  `DEV_FREE_CHECKOUT=1` locally. A paid plan whose
  period has ended falls back to Free automatically.
- Admin panel at `/admin` for emails in `ADMIN_EMAILS`. Suspending a user sends them to
  `/blocked` (appeal with documents) and takes their business offline; approving an appeal
  or "Unsuspend Account" restores both. All account emails go to Mailpit locally.
- Existing databases need the trigger once (new databases get it from `db/schema.sql`):
  run the `enforce_booking_limit` part of `db/schema.sql` with `psql`.

### Widget and website builder

- Dashboard › Widget creates widgets and shows the embed code. The script
  (`/api/widget-script`, also `/widget.js`) adds an iframe running `/embed/widget` with
  microphone permission; only `/embed/*` may be framed by other sites (next.config.mjs).
  Try it on `/widget-demo?w={widget id}` (linked from the Widget page).
- Website Builder edits the site with a live preview; published sites are at `/sites/{slug}`.
  Publishing costs ETB 800/month on the **platform** Chapa account (`CHAPA_SECRET_KEY`).
  Without it, `DEV_FREE_CHECKOUT=1` (development only, set in `.env.development.local`)
  publishes for free and records a 0 payment.

### Client portal

- Clients register at `/portal/register`; the "Confirm your email address" link (Mailpit)
  signs them in and opens `/portal/appointments`. Unconfirmed client accounts can't sign in;
  the portal login offers "Resend confirmation link".
- Everything is matched by the client's email across all businesses: appointments
  (pay cash / online, reschedule → pending, cancel), deposit bookings, purchases with
  tracking, inquiries with replies, and support tickets (images/PDF attachments up to 5 MB).
- "Activate Now" turns a client into a business owner (free plan, industry Other).

### Catalog, storefront and payments

- Photos are stored on this computer in `./uploads` (git-ignored, served at `/uploads/…`);
  only JPG/PNG/WebP/GIF up to 5 MB, checked by their bytes.
- Excel import reads `.xlsx` and `.csv` in the browser (old `.xls` must be re-saved as
  `.xlsx`); the server re-validates every row and saves all rows or none.
- Public pages: marketplace `/catalog`, item page `/catalog/{id}`, storefront `/store/{slug}`.
  The item page's AI widget sends `item_id`, so the agent talks about that item and voice
  bookings are linked to it.
- Deposits ("Book & Pay Deposit"), purchases ("Buy Now", products with a fixed price) and
  online appointment payments use the **business's own Chapa secret key** from
  Settings › Chapa Payments. Chapa takes ETB and USD only, so the business currency must be
  one of those. Use the **test** key (`CHASECK_TEST-…`, free account at dashboard.chapa.co)
  with Chapa's test cards / phone numbers (developer.chapa.co → Testing) — no real money.
  Without a key the item page shows "Online payments are not set up".
- Every online payment is a Chapa hosted checkout (`src/lib/payments.ts`): the server stores
  what to create in `chapa_checkouts`, sends the customer to Chapa, and Chapa returns them
  to `/payments/chapa`, where the server verifies the transaction with Chapa and records the
  booking/order/plan exactly once. On a public `APP_URL` Chapa also calls
  `/api/payments/chapa/callback`, so the payment is recorded even if the tab is closed.
- Databases created before the switch from Stripe: run `db/migrations/2026-10-13-chapa.sql`
  once (keeps data; see the command at the top of that file).

### AI Skills

- Dashboard › AI Skills: the platform's skill menu for the business's industry (real estate
  first: property details, availability, prices, location, site visits, payment plans, bank
  loans, diaspora buyers, legal, construction) plus the owner's own topics. Owners switch
  skills on/off and write their details; "Coming soon" skills are shown but not used yet.
- The menu lives in `db/skills.sql` (re-runnable; loaded automatically for new databases).
  Existing databases: `docker compose exec -T db psql -U frontdesk -d frontdesk < db/skills.sql`.
- Search, photos and compare (skills `re_property_search`, `re_photos`, `re_compare`) are tools
  in AIReceptionist `receptionist/property_tools.py`, added to a call only when the skill is on.
  On web calls they also send cards (listings, photo gallery, comparison table) to the widget on
  the `frontdesk.cards` topic (`src/components/voice/ChatCards.tsx`). Search reads the listing's
  category (For Sale / For Rent) and the Sub-city, Bedrooms and Size (m²) details.
- Company presentation (skill `gen_presentation`, every industry, on by default): when a caller
  asks about the company or its services, the agent's `present_business` tool sends a
  presentation card (intro from the "About us" topic, up to 4 listings with photos, featured
  and caller-relevant first, payment options, a closing slide). The widget opens it full screen
  (`Presenter.tsx`), follows the narration, and the closing slide's "Call me back" form saves a
  lead (`/api/public/leads`) with a notification and email. Inside the embed iframe the widget
  script stretches the iframe over the window while it is open (`callflow:fullscreen`).
  Photo tours open full screen the same way.
- Photo captions (Catalog › item › Photos & Captions): the AI narrates them in a photo tour,
  one sentence per photo, and the widget gallery follows its speech (`cardProgress` in
  `ChatCards.tsx` matches spoken words to captions). "Suggest caption" drafts one with Gemini
  (`GOOGLE_API_KEY`, free AI Studio key, in `.env.development.local`); the owner edits it. After
  the tour the AI invites a site visit or takes the caller's details as a lead. Existing
  databases: run `db/migrations/2026-10-14-photo-captions.sql` once.
- The receptionist (AIReceptionist `receptionist/db.py`) reads the same tables at the start of
  each call, gets full listing details (location, specs, status, deposit), and follows an
  accuracy rule: it only states facts from the skills, FAQs, services and listings.

### Customer journey (Pipeline)

- Dashboard › Pipeline: one card per buyer (matched by the last 9 phone digits or email), the
  stage they reached (New → Engaged → Visit booked → Visited → Reserved → Paying → Handed over,
  or Lost), where they first came from, a timeline of everything they did, notes, a next
  follow-up date and a "Needs follow-up" flag (open buyers quiet for 2 days or due today).
- `db/journey.sql` (re-runnable; loaded automatically for new databases) creates the tables and
  triggers on leads, inquiries, appointments (insert + completed/cancelled), deposits and orders,
  so whatever writes them (dashboard, website, Python voice agent) updates the card, and stages
  only move forward by themselves. It backfills existing rows.
- First-touch source: `src/lib/traffic.ts` keeps `?src=` / `?utm_source=` or the referring site
  (TikTok, Telegram, Facebook…) per browser and sends it with calls and forms; the server sets
  `frontdesk.source` for the write (`sourcedTransaction`, the voice agent's `CALL_SOURCE`). The
  embed script passes the host page's `src` and referrer into the widget iframe.
- Existing databases: `docker compose exec -T db psql -U frontdesk -d frontdesk < db/journey.sql`.

### Telegram (journey phase 2)

- Each business makes a bot with @BotFather and pastes its token in Settings › Telegram (checked
  with Telegram, stored encrypted with `SECRETS_KEY` — the same value must be in
  `AIReceptionist/.env`). Tracking links: `https://t.me/<bot>?start=tiktok` etc.
- Start the worker (in `AIReceptionist`): `.venv/Scripts/python.exe scripts/telegram_worker.py`.
  It long-polls every connected bot (no public URL needed) and answers with the business's AI
  (same prompt as the voice agent) plus tools: find listings, send listing photos as an album
  (read from `FRONTDESK_UPLOADS_DIR`, default `../frontdesk/uploads`), show a "Share my phone
  number" button, leave a message for the team. A shared number links the chat to the buyer's
  Pipeline card (source from the start link).
- Every 5 minutes it sends follow-ups to quiet linked buyers (AI Skills › Follow up quiet buyers
  on Telegram, off by default, at most every 3 days) and reminders the day before visits (AI
  Skills › Visit reminders on Telegram, on by default).
- Pipeline › buyer card › "Message on Telegram" lets the team write to a linked buyer.

### Import from website

- Dashboard › Import Website: the owner pastes their own site and confirms they own it. The
  server (`src/lib/site-import`) reads the home page, sitemap and same-site pages (up to 30,
  most useful first), then Gemini (`GOOGLE_API_KEY`) drafts contact details, listings with
  photos and captions, services, FAQs, AI Skill details and "About us" from the site's own
  words. A code check drops listing numbers (bedrooms, floor, size…) not written on the page.
- Nothing is saved until the owner reviews the draft and clicks Import selected; photos are
  then downloaded into `uploads/`, and social links go to `businesses.social_links`.
- Fetching is SSRF-safe (`fetch.ts`): http(s) only, public addresses only, every redirect
  re-checked, size and time limits. `SITE_IMPORT_ALLOW_PRIVATE=1` (development only) allows a
  local test site. Sites that only render with JavaScript yield little text; the import says so.
- Existing databases: run `db/migrations/2026-10-14-site-import.sql` once.

## Booking Rules

- One appointment at a time per business, regardless of service. Multi-staff/resource scheduling is not implemented.
- Future starts only, at most 366 days ahead. All times use the configured business time zone.
- Closed days, starts before opening, and ends after closing are rejected. Overnight opening hours are not supported.
- The database calculates the booked end time from the service duration; client-submitted duration cannot override it.
- An exclusion constraint prevents overlapping non-cancelled bookings, including concurrent inserts. Adjacent bookings are allowed.
- New records must be scheduled. Only scheduled records can become completed or cancelled; completed/cancelled bookings cannot be reopened.
- Completion is only allowed after the booked end. To reschedule, cancel the old booking and create a new one. No confirmation emails are sent.
- Existing booked times remain fixed when service durations or business hours change. Review existing appointments before changing business time zones or hours.
- Supported zones: Africa/Addis_Ababa, UTC, Europe/London, America/New_York. Nonexistent daylight-saving local times are rejected. Ambiguous clock-back times currently use the timezone library's default occurrence; the details view shows the resulting numeric offset.
- Prices are the current service menu, not invoices, receipts, or historical revenue. Customers are derived from entered phone numbers, not a separate verified identity system.

## Verification

```sh
npm test
npm run test:database
npm run type-check
npm run lint
npm run build
npm audit --omit=dev
```

`test:database` requires Docker. It uses `postgres:17-alpine` in a disposable,
network-disabled container with no published ports, no credentials, no host
mounts, and a temporary database. It checks real PostgreSQL RLS and booking
constraints with simulated Supabase auth roles; it does not connect to a real
Supabase project or alter other Docker services. Docker may download the image.

With the local app running:

```sh
npm run test:browser
```

The browser suite uses a separate headless Edge session by default. Set
`BROWSER_CHANNEL` to `chrome` for installed Chrome, or another available Playwright
channel. Set `PREVIEW_URL` when using a different local port. It assumes the two
Supabase settings are absent and tests the demo plus unconfigured-account gates.
It does not submit credentials, create hosted accounts, or send email. Once real
Supabase settings are configured, run this suite against a separate unconfigured
demo build; do not treat its disabled-login assertions as live authentication tests.

The suite exercises creation, reload persistence, inactive services, overlapping
bookings, cancellation confirmation, customer history, settings validation, demo
reset, corrupt-storage recovery, and five viewport sizes (320 through 1920 pixels).
Screenshots and the browser report go into ignored `verification/`.

## Security and Release Gates

The inherited Next.js 14 release had critical npm advisories. This implementation
uses Next.js 15.5.24 and matching ESLint configuration, with an exact PostCSS 8.5.29
override. `npm audit --omit=dev` reported zero production vulnerabilities on
2026-10-07. The full install audit still reports nine development-tool findings
(two moderate, seven high); review those before using untrusted repositories or
build inputs. An npm audit is not a full security audit, and future advisories may change.

Before any public deployment or real customer pilot:

- Verify hosted Supabase signup, confirmation, login, recovery, session expiry, account switching, and two-account isolation end to end.
- Review database permissions, backups, retention/deletion procedures, monitoring, and recovery. No customer data deletion workflow is included yet.
- Configure production environment variables before building; public Next.js values are embedded at build time. Use private deployment settings or ignored `.env.production.local`, never the tracked `.env.local`.
- Use HTTPS, appropriate auth rate limits/CAPTCHA, business privacy notices, and reviewed terms. Do not collect health information in this pilot.
- Recheck production and build-tool dependencies, and verify the deployment host. Keep this preview bound to loopback until those checks are complete.
- Test real operating hours, currencies, phone formats, and the single-booking-capacity assumption with the business owner.

AI voice quality, Amharic support, Ethiopian phone-number/provider availability,
payment eligibility, consent for calls, and provider billing remain unverified.

## Source Map

- `src/lib/booking.ts`: domain types and booking/business validation.
- `src/providers/BusinessProvider.tsx`: demo/live data boundary and Supabase writes.
- `src/components/WorkspaceApp.tsx`: dashboard views and editing dialogs.
- `src/components/BusinessSettings.tsx`: onboarding and weekly schedule.
- `src/components/AuthForm.tsx`: real authentication and recovery forms.
- `supabase/schema.sql`: database tables, policies, trigger, exclusion constraint.
- `public/images/SOURCES.md`: illustrative demo image provenance. It is not a real customer-business photograph.