import nodemailer, { type Transporter } from 'nodemailer';
import { APP_NAME } from '@/constants';

// Server-only. Outgoing email over SMTP_URL; locally that is Mailpit
// (docker compose service "mail", inbox at http://127.0.0.1:8025), so nothing
// reaches a real recipient. Without SMTP_URL emails are skipped, not errors.

const globalForMail = globalThis as unknown as { frontdeskMail?: Transporter };

export const emailConfigured = Boolean(process.env.SMTP_URL);

function transport() {
  globalForMail.frontdeskMail ??= nodemailer.createTransport(process.env.SMTP_URL);
  return globalForMail.frontdeskMail;
}

export function appUrl(path = '') {
  return `${(process.env.APP_URL ?? 'http://127.0.0.1:5196').replace(/\/$/, '')}${path}`;
}

/** Sends one email; returns false (and logs) instead of throwing. */
export async function sendEmail(message: { to: string; subject: string; html: string; text: string }) {
  if (!emailConfigured || !message.to) return false;
  try {
    await transport().sendMail({
      from: process.env.MAIL_FROM ?? `"${APP_NAME}" <onboarding@callflow.local>`,
      ...message,
    });
    return true;
  } catch (error) {
    console.error('Email not sent:', message.subject, error);
    return false;
  }
}

export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
}

export type EmailContent = {
  heading: string;          // header title, e.g. "✓ Test Drive Confirmed"
  business: string;
  greeting?: string;        // "Hi Hana,"
  paragraphs: string[];
  details?: [label: string, value: string][];
  button?: { label: string; href: string };
  footnote?: string;
};

/**
 * Shared layout (APP_SPEC §5): light pink page, centered ~620px card,
 * dark-red→black gradient header, pink details box with uppercase labels.
 */
export function renderEmail(content: EmailContent) {
  const details = (content.details ?? []).filter(([, value]) => value);
  const html = `<!doctype html><html><body style="margin:0;background:#fdf2f4;font-family:Arial,Helvetica,sans-serif;color:#1f1f23">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(127,29,29,.12)">
<tr><td style="background:linear-gradient(135deg,#7f1d1d,#0b0b0d);background-color:#450a0a;padding:28px 32px">
<div style="font-size:22px;font-weight:bold;color:#ffffff">${escapeHtml(content.heading)}</div>
<div style="margin-top:6px;font-size:14px;color:#fecaca">${escapeHtml(content.business)}</div>
</td></tr>
<tr><td style="padding:28px 32px;font-size:15px;line-height:1.6">
${content.greeting ? `<p style="margin:0 0 14px">${escapeHtml(content.greeting)}</p>` : ''}
${content.paragraphs.map(paragraph => `<p style="margin:0 0 14px">${escapeHtml(paragraph)}</p>`).join('\n')}
${details.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#fdf2f4;border-radius:10px">
${details.map(([label, value]) => `<tr><td style="padding:12px 18px 0;font-size:11px;font-weight:bold;letter-spacing:.08em;text-transform:uppercase;color:#991b1b">${escapeHtml(label)}</td></tr>
<tr><td style="padding:2px 18px 12px;font-size:15px">${escapeHtml(value)}</td></tr>`).join('\n')}
</table>` : ''}
${content.button ? `<p style="margin:22px 0"><a href="${escapeHtml(content.button.href)}" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${escapeHtml(content.button.label)}</a></p>` : ''}
${content.footnote ? `<p style="margin:14px 0 0;font-size:13px;color:#6b7280">${escapeHtml(content.footnote)}</p>` : ''}
</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #f3e8ea;font-size:12px;color:#9ca3af">This email was sent by ${escapeHtml(content.business)} via ${APP_NAME}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    content.heading, content.business, '',
    ...(content.greeting ? [content.greeting] : []),
    ...content.paragraphs,
    ...details.map(([label, value]) => `${label}: ${value}`),
    ...(content.button ? ['', `${content.button.label} ${content.button.href}`] : []),
    ...(content.footnote ? ['', content.footnote] : []),
    '', `This email was sent by ${content.business} via ${APP_NAME}`,
  ].join('\n');
  return { html, text };
}
