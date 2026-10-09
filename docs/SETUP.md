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

- Plans: Free (1 agent, 5 bookings total), Pro $49 (10 agents, 99 bookings per 30-day
  period), Business $199 (unlimited). The booking limit is the database trigger
  `enforce_booking_limit`, so the widget, voice agent, dashboard and portal all obey it.
  Upgrades use the platform Stripe keys, or `DEV_FREE_CHECKOUT=1` locally. A paid plan whose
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
  Publishing costs $29/month on the **platform** Stripe account (`STRIPE_SECRET_KEY`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`). Without them, `DEV_FREE_CHECKOUT=1` (development
  only, set in `.env.development.local`) publishes for free and records a $0 payment.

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
- Deposits ("Book & Pay Deposit") and purchases ("Buy Now", products with a fixed price) use
  the **business's own Stripe keys** from Settings › Stripe. Use Stripe **test** keys
  (`pk_test_…` / `sk_test_…`, free account) and test card 4242 4242 4242 4242 — no real money.
  Without keys the item page shows "Online payments are not set up". After payment the
  server re-checks the PaymentIntent with Stripe and records the booking/order once
  (no webhook needed locally).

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