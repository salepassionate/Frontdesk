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

Frontdesk runs entirely on this computer: a Postgres database in Docker, the
Next.js dashboard, and the Python AI receptionist (sibling folder
`AIReceptionist`) which reads and writes the same database. Supabase is no
longer used; `supabase/schema.sql` is kept only for reference.

1. Start the database (the schema in `db/schema.sql` loads on first start):

```sh
docker compose up -d
```

2. Copy `.env.example` to `.env.development.local` (it holds `DATABASE_URL`), then
   run `npm run dev -- --hostname 127.0.0.1 --port 5196` and create an account at `/signup`.
   Accounts are local email/password logins (scrypt-hashed, httpOnly session cookie).
   Password reset by email is not available yet.
3. Set up the business, add at least one service (bookable by the AI), then open
   **AI receptionist** to set the greeting, personality, FAQs and transfer contacts.
4. That page shows the business id. In `AIReceptionist/.env` set
   `DATABASE_URL` (same value) and `RECEPTIONIST_BUSINESS_ID=<id>`, then run
   `.venv\Scripts\python -m receptionist.agent console` to talk to it.
   Its bookings appear under **Appointments** (tagged AI); its messages and call
   transcripts under **Calls & messages**.

Tenant isolation: every API route scopes queries to the signed-in owner's
business (`src/lib/api-server.ts`). There is no row-level security, so all
data access must go through those routes. `docker compose down -v` deletes all data.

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