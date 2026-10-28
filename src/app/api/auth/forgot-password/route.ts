import { APP_NAME } from '@/constants';
import { fail, ok, readJson } from '@/lib/api-server';
import { signToken } from '@/lib/crypto';
import { query } from '@/lib/db';
import { appUrl, renderEmail, sendEmail } from '@/lib/email';

export async function POST(request: Request) {
  try {
    const { email } = await readJson(request);
    const address = String(email ?? '').trim().toLowerCase();

    if (address && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      const [user] = await query<{ id: string; email: string; full_name: string }>(
        'select id, email, full_name from users where email = $1',
        [address],
      );

      if (user) {
        const token = signToken('reset-password', user.id, 3600);
        const resetUrl = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);

        await sendEmail({
          to: user.email,
          subject: `Reset your ${APP_NAME} password`,
          ...renderEmail({
            heading: 'Reset your password',
            business: APP_NAME,
            greeting: `Hi ${user.full_name || 'there'},`,
            paragraphs: [
              'We received a request to reset the password for your account. Click the button below to choose a new password:',
            ],
            button: { label: 'Reset Password →', href: resetUrl },
            footnote: 'This link will expire in 1 hour. If you did not request this, you can safely ignore this email.',
          }),
        }).catch(() => undefined);
      }
    }

    // Always respond with success to prevent email enumeration
    return ok({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
