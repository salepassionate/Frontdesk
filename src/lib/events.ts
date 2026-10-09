import { query } from './db';
import { appUrl, renderEmail, sendEmail, type EmailContent } from './email';
import { formatPrice } from './utils';
import { termsFor, type IndustryTerms } from '@/constants';

// Server-only. Side effects of appointment changes, shared by the widget,
// the dashboard and the voice receptionist (via /api/internal/events):
// a dashboard notification plus the customer / owner emails (APP_SPEC §5–6).
// Emails are best-effort; the appointment change itself already happened.

type AppointmentContext = {
  id: string; customer_name: string; customer_email: string; customer_phone: string;
  service_name: string; interest: string; budget: string; scheduled_at: Date; duration_minutes: number;
  business_id: string; business: string; industry_id: string; timezone: string; currency: string;
  address: string; phone: string; business_email: string; owner_email: string;
};

async function load(appointmentId: string) {
  const [row] = await query<AppointmentContext>(
    `select a.id, a.customer_name, a.customer_email::text, a.customer_phone, a.service_name, a.interest, a.budget,
            a.scheduled_at, a.duration_minutes, b.id as business_id, b.name as business, b.industry_id, b.timezone,
            b.currency, b.address, b.phone, b.email::text as business_email, u.email::text as owner_email
     from appointments a join businesses b on b.id = a.business_id join users u on u.id = b.owner_id
     where a.id = $1`,
    [appointmentId],
  );
  if (!row) throw new Error(`Appointment ${appointmentId} not found.`);
  return { ...row, terms: termsFor(row.industry_id) };
}

type Loaded = Awaited<ReturnType<typeof load>>;

function when(date: Date, timeZone: string, style: 'long' | 'short' | 'day') {
  const options: Intl.DateTimeFormatOptions = style === 'long'
    ? { dateStyle: 'full', timeStyle: 'short', timeZone }
    : style === 'short'
      ? { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }
      : { month: 'short', day: 'numeric', year: 'numeric', timeZone };
  const text = new Intl.DateTimeFormat('en-US', options).format(date);
  if (style !== 'long') return text;
  const zone = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(date).find(part => part.type === 'timeZoneName')?.value ?? '';
  // e.g. "Monday, October 12, 2026 at 10:45 AM GMT-4"
  return `${text} ${zone}`.trim();
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const what = (a: Loaded) => a.service_name || a.interest || a.terms.appointment;

function notify(a: Loaded, type: string, title: string, description: string, link = '/dashboard/appointments') {
  return query(
    'insert into notifications (business_id, type, title, description, link) values ($1, $2, $3, $4, $5)',
    [a.business_id, type, title, description, link],
  );
}

function bookingDetails(a: Loaded): [string, string][] {
  return [
    ['Date & Time', when(a.scheduled_at, a.timezone, 'long')],
    ['Item / Service', what(a)],
    ['Budget Range', a.budget],
    ['Location', a.address],
    ['Contact', [a.phone, a.business_email].filter(Boolean).join(' · ')],
  ];
}

async function email(to: string, subject: string, content: EmailContent) {
  return (await sendEmail({ to, subject, ...renderEmail(content) })) ? to : null;
}

const ownerAddress = (a: Loaded) => a.business_email || a.owner_email;
const lower = (terms: IndustryTerms) => terms.appointment.toLowerCase();

/** Any new appointment (voice, widget form, Agent Studio, item Schedule). */
export async function appointmentBooked(appointmentId: string) {
  const a = await load(appointmentId);
  const term = a.terms.appointment;
  await notify(a, 'new_booking', `New ${term} Booked`,
    `${a.customer_name} booked ${a.service_name || `a ${lower(a.terms)}`} for ${when(a.scheduled_at, a.timezone, 'short')}`);
  const sent = await Promise.all([
    email(a.customer_email, `${term} Confirmed — ${a.business}`, {
      heading: `✓ ${term} Confirmed`, business: a.business, greeting: `Hi ${a.customer_name},`,
      paragraphs: [`Your ${lower(a.terms)} has been successfully booked. Here are your details:`],
      details: bookingDetails(a),
      footnote: 'If you need to reschedule or cancel, please contact us at least 24 hours in advance. You can also manage your bookings through our client portal.',
      button: { label: 'View in Client Portal →', href: appUrl('/portal') },
    }),
    email(ownerAddress(a), `New ${term} — ${a.customer_name} on ${when(a.scheduled_at, a.timezone, 'day')}`, {
      heading: `📅 New ${term} Booked`, business: a.business,
      paragraphs: [`A new ${lower(a.terms)} has been booked.`],
      details: [['Client', a.customer_name], ['Phone', a.customer_phone], ['Email', a.customer_email], ...bookingDetails(a).slice(0, 3)],
      button: { label: 'Open Dashboard →', href: appUrl('/dashboard/appointments') },
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

export async function appointmentCompleted(appointmentId: string) {
  const a = await load(appointmentId);
  const term = a.terms.appointment;
  await notify(a, 'appointment_updated', `${term} Completed`, `${a.customer_name}'s ${lower(a.terms)} is marked complete`);
  const sent = await Promise.all([
    email(a.customer_email, `${term} Completed — ${a.business}`, {
      heading: `★ ${term} Completed`, business: a.business, greeting: `Hi ${a.customer_name},`,
      paragraphs: ['Thank you for meeting with us! We hope everything went well and look forward to seeing you again.'],
      details: [['Date & Time', when(a.scheduled_at, a.timezone, 'long')], ['Item / Service', what(a)]],
    }),
    email(ownerAddress(a), `[CallFlow AI] ${term} completed — ${a.business}`, {
      heading: `${term} Update`, business: `${a.business} — CallFlow AI`,
      paragraphs: [`The ${lower(a.terms)} below was marked completed.`],
      details: [['Client', a.customer_name], ['Phone', a.customer_phone], ['Date & Time', when(a.scheduled_at, a.timezone, 'long')]],
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

export async function appointmentCancelled(appointmentId: string, by: 'business' | 'customer') {
  const a = await load(appointmentId);
  const term = a.terms.appointment;
  await notify(a, 'appointment_cancelled', by === 'customer' ? `${term} Cancelled by Customer` : `${term} Cancelled`,
    by === 'customer' ? `${a.customer_name} cancelled their ${lower(a.terms)}` : `${a.customer_name}'s ${lower(a.terms)} was cancelled`);
  const sent = await Promise.all([
    email(a.customer_email, `${term} Cancelled — ${a.business}`, {
      heading: `✕ ${term} Cancelled`, business: a.business, greeting: `Hi ${a.customer_name},`,
      paragraphs: [`We're sorry, your ${lower(a.terms)} has been cancelled.`, 'You are welcome to book a new time whenever it suits you.'],
      details: [['Date & Time', when(a.scheduled_at, a.timezone, 'long')], ['Item / Service', what(a)]],
    }),
    by === 'customer'
      ? email(ownerAddress(a), `[Cancellation] ${a.customer_name} cancelled their ${lower(a.terms)} — ${when(a.scheduled_at, a.timezone, 'short')}`, {
        heading: `${term} Cancelled`, business: a.business,
        paragraphs: [`${a.customer_name} cancelled their ${lower(a.terms)}.`],
        details: [['Client', a.customer_name], ['Phone', a.customer_phone], ['Date & Time', when(a.scheduled_at, a.timezone, 'long')]],
      })
      : null,
  ]);
  return sent.filter(Boolean) as string[];
}

export async function appointmentRescheduled(appointmentId: string, previousStart: Date) {
  const a = await load(appointmentId);
  const term = a.terms.appointment;
  const from = when(previousStart, a.timezone, 'short');
  const to = when(a.scheduled_at, a.timezone, 'short');
  await notify(a, 'appointment_updated', `${term} Rescheduled`, `${a.customer_name} rescheduled from ${from} to ${to}`);
  const sent = await Promise.all([
    email(a.customer_email, `${term} Rescheduled — ${a.business}`, {
      heading: `📅 ${term} Rescheduled`, business: a.business, greeting: `Hi ${a.customer_name},`,
      paragraphs: [`Your ${lower(a.terms)} has been rescheduled. Here are the new details:`],
      details: bookingDetails(a),
      button: { label: 'View in Client Portal →', href: appUrl('/portal') },
    }),
    email(ownerAddress(a), `[CallFlow AI] ${term} Rescheduled — ${a.customer_name}`, {
      heading: `${term} Update`, business: `${a.business} — CallFlow AI`,
      paragraphs: [`${firstName(a.customer_name)}'s ${lower(a.terms)} moved from ${from} to ${to}.`],
      details: [['Client', a.customer_name], ['Phone', a.customer_phone], ['New Date & Time', when(a.scheduled_at, a.timezone, 'long')]],
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

export async function cashPaymentRecorded(appointmentId: string, amount: number) {
  const a = await load(appointmentId);
  await notify(a, 'payment_updated', 'Payment Updated', `Payment status changed to cash — ${formatPrice(amount, a.currency)} received`);
  return [] as string[];
}
