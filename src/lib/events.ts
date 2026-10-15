import { query } from './db';
import { appUrl, renderEmail, sendEmail, type EmailContent } from './email';
import { formatPrice } from './utils';
import { APP_NAME, termsFor, type IndustryTerms } from '@/constants';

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
    email(ownerAddress(a), `[${APP_NAME}] ${term} completed — ${a.business}`, {
      heading: `${term} Update`, business: `${a.business} — ${APP_NAME}`,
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
    email(ownerAddress(a), `[${APP_NAME}] ${term} Rescheduled — ${a.customer_name}`, {
      heading: `${term} Update`, business: `${a.business} — ${APP_NAME}`,
      paragraphs: [`${firstName(a.customer_name)}'s ${lower(a.terms)} moved from ${from} to ${to}.`],
      details: [['Client', a.customer_name], ['Phone', a.customer_phone], ['New Date & Time', when(a.scheduled_at, a.timezone, 'long')]],
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

/** Portal "Pay in Person (Cash)" (APP_SPEC F2, Flow 12). */
export async function cashPaymentSelected(appointmentId: string, amount: number | null) {
  const a = await load(appointmentId);
  const money = amount ? formatPrice(amount, a.currency) : 'the amount due';
  await notify(a, 'payment_updated', 'Cash Payment Selected', `${a.customer_name} will pay ${money} in cash for their ${lower(a.terms)}`);
}

/** Portal "Pay Online" succeeded (Flow 12). */
export async function appointmentPaidOnline(appointmentId: string, amount: number) {
  const a = await load(appointmentId);
  const money = formatPrice(amount, a.currency);
  await notify(a, 'payment_updated', 'Payment Received', `${a.customer_name} paid ${money} online for their ${lower(a.terms)}`);
  const sent = await email(a.customer_email, `Payment Received — ${a.business}`, {
    heading: '✓ Payment Received', business: a.business, greeting: `Hi ${a.customer_name},`,
    paragraphs: [`Thank you! We received your payment of ${money} for your ${lower(a.terms)}.`],
    details: [['Date & Time', when(a.scheduled_at, a.timezone, 'long')], ['Item / Service', what(a)], ['Amount paid', money]],
    button: { label: 'View in Client Portal →', href: appUrl('/portal/appointments') },
  });
  return [sent].filter(Boolean) as string[];
}

export async function cashPaymentRecorded(appointmentId: string, amount: number) {
  const a = await load(appointmentId);
  await notify(a, 'payment_updated', 'Payment Updated', `Payment status changed to cash — ${formatPrice(amount, a.currency)} received`);
  return [] as string[];
}

// ---------------------------------------------------------------------------
// Catalog commerce: inquiries, deposits, orders (APP_SPEC §5–6, Flows 5, 7, 8)
// ---------------------------------------------------------------------------

type BusinessContext = { id: string; name: string; currency: string; business_email: string; owner_email: string };

async function businessFor(businessId: string) {
  const [row] = await query<BusinessContext>(
    `select b.id, b.name, b.currency, b.email::text as business_email, u.email::text as owner_email
     from businesses b join users u on u.id = b.owner_id where b.id = $1`,
    [businessId],
  );
  if (!row) throw new Error(`Business ${businessId} not found.`);
  return { ...row, inbox: row.business_email || row.owner_email };
}

function notifyBusiness(businessId: string, type: string, title: string, description: string, link: string) {
  return query(
    'insert into notifications (business_id, type, title, description, link) values ($1, $2, $3, $4, $5)',
    [businessId, type, title, description, link],
  );
}

type InquiryContext = {
  business_id: string; client_name: string; client_email: string; client_phone: string; message: string; reply: string; title: string;
};

async function loadInquiry(inquiryId: string) {
  const [row] = await query<InquiryContext>(
    `select q.business_id, q.client_name, q.client_email::text as client_email, q.client_phone, q.message, q.reply, i.title
     from catalog_inquiries q join catalog_items i on i.id = q.item_id where q.id = $1`,
    [inquiryId],
  );
  return row;
}

export async function inquiryCreated(inquiryId: string) {
  const q = await loadInquiry(inquiryId);
  const b = await businessFor(q.business_id);
  await notifyBusiness(b.id, 'new_inquiry', 'New Catalog Inquiry', `${q.client_name} asked about "${q.title}"`, '/dashboard/storefront?tab=inquiries');
  const sent = await email(b.inbox, `New Inquiry — ${q.client_name} asked about ${q.title}`, {
    heading: '💬 New Catalog Inquiry', business: b.name,
    paragraphs: [`${q.client_name} has a question about ${q.title}:`, q.message],
    details: [['Client', q.client_name], ['Email', q.client_email], ['Phone', q.client_phone]],
    button: { label: 'Reply in Dashboard →', href: appUrl('/dashboard/storefront?tab=inquiries') },
  });
  return [sent].filter(Boolean) as string[];
}

export async function inquiryReplied(inquiryId: string) {
  const q = await loadInquiry(inquiryId);
  const b = await businessFor(q.business_id);
  const sent = await email(q.client_email, `Re: ${q.title} — ${b.name}`, {
    heading: 'Reply to Your Inquiry', business: b.name, greeting: `Hi ${q.client_name},`,
    paragraphs: [`${b.name} replied to your question about ${q.title}:`, q.reply],
    details: [['Your question', q.message]],
    button: { label: 'View in Client Portal →', href: appUrl('/portal/inquiries') },
  });
  return [sent].filter(Boolean) as string[];
}

export async function depositPaid(bookingId: string) {
  const [d] = await query<{
    business_id: string; client_name: string; client_email: string; client_phone: string; deposit_amount: number;
    payment_ref: string; title: string;
  }>(
    `select d.business_id, d.client_name, d.client_email::text as client_email, d.client_phone,
            d.deposit_amount::float as deposit_amount, d.payment_ref, i.title
     from item_bookings d join catalog_items i on i.id = d.item_id where d.id = $1`,
    [bookingId],
  );
  const b = await businessFor(d.business_id);
  const amount = formatPrice(d.deposit_amount, b.currency);
  await notifyBusiness(b.id, 'new_deposit', 'New Booking Deposit Received', `${d.client_name} paid a ${amount} deposit for ${d.title}`, '/dashboard/storefront?tab=bookings');
  const sent = await Promise.all([
    email(d.client_email, `Booking Deposit Confirmed — ${d.title}`, {
      heading: 'Item Booked!', business: b.name, greeting: `Hi ${d.client_name},`,
      paragraphs: [`Your booking deposit for ${d.title} was received. ${b.name} will be in touch within 1–2 business days to confirm.`],
      details: [['Item', d.title], ['Deposit paid', amount], ['Reference', d.payment_ref]],
      button: { label: 'View My Bookings →', href: appUrl('/portal/bookings') },
    }),
    email(b.inbox, `New Booking Deposit — ${d.client_name} reserved ${d.title}`, {
      heading: 'New Booking Deposit Received', business: b.name,
      paragraphs: [`${d.client_name} paid a ${amount} deposit to reserve ${d.title}. Please confirm with them within 1–2 business days.`],
      details: [['Client', d.client_name], ['Email', d.client_email], ['Phone', d.client_phone], ['Payment ref', d.payment_ref]],
      button: { label: 'Open Storefront →', href: appUrl('/dashboard/storefront?tab=bookings') },
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

type OrderContext = {
  business_id: string; order_number: string; buyer_name: string; buyer_email: string; buyer_phone: string;
  purchase_price: number; status: string; ship_address: string; ship_city: string; ship_state: string; ship_zip: string; title: string;
};

async function loadOrder(orderId: string) {
  const [row] = await query<OrderContext>(
    `select o.business_id, o.order_number, o.buyer_name, o.buyer_email::text as buyer_email, o.buyer_phone,
            o.purchase_price::float as purchase_price, o.status, o.ship_address, o.ship_city, o.ship_state, o.ship_zip,
            coalesce(i.title, 'your item') as title
     from item_orders o left join catalog_items i on i.id = o.item_id where o.id = $1`,
    [orderId],
  );
  return row;
}

export async function orderPlaced(orderId: string) {
  const o = await loadOrder(orderId);
  const b = await businessFor(o.business_id);
  const price = formatPrice(o.purchase_price, b.currency);
  const shipTo = [o.ship_address, o.ship_city, o.ship_state, o.ship_zip].filter(Boolean).join(', ');
  await notifyBusiness(b.id, 'new_order', 'New Order Received', `${o.buyer_name} purchased ${o.title} for ${price}`, '/dashboard/orders');
  const sent = await Promise.all([
    email(o.buyer_email, `Order Confirmed — ${o.title}`, {
      heading: '🛍 Order Confirmed', business: b.name, greeting: `Hi ${o.buyer_name},`,
      paragraphs: [`Thank you for your purchase! ${b.name} is preparing your order and will email you tracking updates.`],
      details: [['Item', o.title], ['Total paid', price], ['Order number', o.order_number], ['Ship to', shipTo]],
      button: { label: 'Track in Client Portal →', href: appUrl('/portal/purchases') },
    }),
    email(b.inbox, `New Order — ${o.buyer_name} purchased ${o.title}`, {
      heading: 'New Order Received', business: b.name,
      paragraphs: [`${o.buyer_name} purchased ${o.title} for ${price}.`],
      details: [['Order number', o.order_number], ['Buyer', o.buyer_name], ['Email', o.buyer_email], ['Phone', o.buyer_phone], ['Ship to', shipTo]],
      button: { label: 'Open Orders →', href: appUrl('/dashboard/orders') },
    }),
  ]);
  return sent.filter(Boolean) as string[];
}

/** "Order Update — {Status}: {Item}" to the buyer (Flow 7). */
export async function orderStatusChanged(orderId: string) {
  const o = await loadOrder(orderId);
  const b = await businessFor(o.business_id);
  const status = o.status.charAt(0).toUpperCase() + o.status.slice(1);
  const sent = await email(o.buyer_email, `Order Update — ${status}: ${o.title}`, {
    heading: 'Order Update', business: b.name, greeting: `Hi ${o.buyer_name},`,
    paragraphs: [`Your order for ${o.title} has been updated to: ${status}.`],
    details: [['Order number', o.order_number], ['Status', status]],
    button: { label: 'Track in Client Portal →', href: appUrl('/portal/purchases') },
  });
  return [sent].filter(Boolean) as string[];
}

/** A caller left their phone number on the AI presentation's closing slide. */
export async function presentationLead(leadId: string) {
  const [lead] = await query<{ business_id: string; name: string; phone: string; interest: string }>(
    'select business_id, name, phone, interest from leads where id = $1', [leadId],
  );
  if (!lead) return [];
  const b = await businessFor(lead.business_id);
  await notifyBusiness(b.id, 'new_lead', 'New Lead from AI Presentation', `${lead.name} (${lead.phone}) wants a call back`, '/dashboard/leads');
  const sent = await email(b.inbox, `New lead — ${lead.name} wants a call back`, {
    heading: '📞 New Lead', business: b.name,
    paragraphs: [`${lead.name} watched your AI presentation and asked your sales team to call back.`],
    details: [['Name', lead.name], ['Phone', lead.phone], ['Interested in', lead.interest]],
    button: { label: 'Open Leads →', href: appUrl('/dashboard/leads') },
  });
  return [sent].filter(Boolean) as string[];
}
