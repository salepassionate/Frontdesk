import { signToken, verifyToken } from './crypto';
import { query } from './db';
import { appUrl, renderEmail, sendEmail } from './email';
import { APP_NAME } from '@/constants';

// Server-only. "Confirm your email address" for client portal accounts
// (APP_SPEC B4, Flow 3). The link is a signed token valid for 24 hours.

const PURPOSE = 'verify-email';

export async function sendVerificationEmail(userId: string) {
  const [user] = await query<{ email: string; full_name: string }>('select email::text, full_name from users where id = $1', [userId]);
  if (!user) return false;
  const link = appUrl(`/api/auth/verify?token=${encodeURIComponent(signToken(PURPOSE, userId, 24 * 3600))}`);
  return sendEmail({
    to: user.email,
    subject: 'Confirm your email address',
    ...renderEmail({
      heading: 'Confirm your email address', business: APP_NAME, greeting: `Hi ${user.full_name || 'there'},`,
      paragraphs: ['Follow the link below to confirm this email address and finish signing up.'],
      button: { label: 'Confirm email address', href: link },
      footnote: 'The link expires in 24 hours. If you did not create an account, ignore this email.',
    }),
  });
}

/** Marks the account verified; returns the user id, or null for a bad/expired link. */
export async function confirmEmail(token: string) {
  const userId = verifyToken(PURPOSE, token);
  if (!userId) return null;
  const rows = await query<{ id: string }>('update users set email_verified = true where id = $1 returning id', [userId]);
  return rows[0]?.id ?? null;
}

/** Client-only accounts (no business) must confirm their email before signing in. */
export async function needsVerification(userId: string) {
  const [row] = await query<{ blocked: boolean }>(
    `select (not u.email_verified and exists (select 1 from client_profiles c where c.user_id = u.id)
             and not exists (select 1 from businesses b where b.owner_id = u.id)) as blocked
     from users u where u.id = $1`,
    [userId],
  );
  return Boolean(row?.blocked);
}
