import { HttpError } from './api-server';
import { query } from './db';
import { appUrl, renderEmail, sendEmail } from './email';
import { isUploadUrl } from './uploads';

// Server-only. Support tickets between a client and a business (APP_SPEC F5,
// C21, Flow 14). Clients write from the portal, staff from the dashboard.

export const TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;

export type Ticket = {
  id: string; business_id: string; business_name: string; client_user_id: string | null; client_name: string;
  client_email: string; subject: string; status: (typeof TICKET_STATUSES)[number]; created_at: string; updated_at: string;
};

export const TICKET_SELECT = `
  select t.id, t.business_id, b.name as business_name, t.client_user_id, t.client_name, t.client_email::text as client_email,
         t.subject, t.status, t.created_at, t.updated_at
  from support_tickets t join businesses b on b.id = t.business_id`;

export function messagesFor(ticketId: string) {
  return query(
    `select id, sender_role, body, attachment_url, attachment_name, attachment_size, created_at
     from support_messages where ticket_id = $1 order by id`,
    [ticketId],
  );
}

/** Validates and stores one message; closed tickets take no replies. */
export async function addMessage(ticket: Ticket, role: 'client' | 'staff', input: Record<string, unknown>) {
  if (ticket.status === 'closed') throw new HttpError(400, 'This ticket is closed. Change status to reply.');
  const body = String(input.body ?? '').trim().slice(0, 4000);
  const attachment = input.attachment as { url?: unknown; name?: unknown; size?: unknown } | undefined;
  const url = typeof attachment?.url === 'string' && isUploadUrl(attachment.url) ? attachment.url : '';
  if (!body && !url) throw new HttpError(400, 'Write a message or attach a file.');
  const [message] = await query(
    `insert into support_messages (ticket_id, sender_role, body, attachment_url, attachment_name, attachment_size)
     values ($1, $2, $3, $4, $5, $6) returning id, sender_role, body, attachment_url, attachment_name, attachment_size, created_at`,
    [ticket.id, role, body, url, url ? String(attachment?.name ?? 'attachment').slice(0, 120) : '',
      url && Number.isFinite(Number(attachment?.size)) ? Number(attachment?.size) : null],
  );
  await query('update support_tickets set updated_at = now() where id = $1', [ticket.id]);

  if (role === 'client') {
    await query(
      `insert into notifications (business_id, type, title, description, link) values ($1, 'support', 'New Support Message', $2, '/dashboard/support')`,
      [ticket.business_id, `${ticket.client_name || ticket.client_email}: ${ticket.subject}`],
    );
  } else if (ticket.client_email) {
    // "Re: {subject} — {Business}" (APP_SPEC §5).
    await sendEmail({
      to: ticket.client_email, subject: `Re: ${ticket.subject} — ${ticket.business_name}`,
      ...renderEmail({
        heading: 'Support Reply', business: ticket.business_name, greeting: `Hi ${ticket.client_name || 'there'},`,
        paragraphs: ['The support team has replied to your request:', body || '(sent you a file)'],
        details: [['Subject', ticket.subject]],
        button: { label: 'Open Support in Client Portal →', href: appUrl('/portal/support') },
      }),
    });
  }
  return message;
}
