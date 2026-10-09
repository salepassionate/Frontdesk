import { HttpError } from './api-server';
import { query, transaction } from './db';
import { appUrl, renderEmail, sendEmail } from './email';
import { APP_NAME } from '@/constants';

// Server-only. Account suspension and appeals (APP_SPEC G2, G11, G13, Flow 19).
// Suspending sets the user to "suspended" (every signed-in page sends them to
// /blocked on their next request) and switches their business off — which hides its storefront,
// catalog, widgets and website and stops the AI agent taking calls.

export async function activeBlock(userId: string) {
  const [block] = await query<{ id: string; user_message: string; internal_reason: string; created_at: string }>(
    'select id, user_message, internal_reason, created_at from account_blocks where user_id = $1 and lifted_at is null order by created_at desc limit 1',
    [userId],
  );
  return block ?? null;
}

function accountEmail(to: string, subject: string, heading: string, paragraphs: string[], button?: { label: string; href: string }) {
  return sendEmail({ to, subject, ...renderEmail({ heading, business: APP_NAME, paragraphs, button }) });
}

export async function suspendUser(adminId: string, userId: string, input: { internalReason: string; userMessage: string; sendEmail: boolean }) {
  const internalReason = input.internalReason.trim().slice(0, 2000);
  const userMessage = input.userMessage.trim().slice(0, 2000);
  if (!internalReason || !userMessage) throw new HttpError(400, 'Enter both the internal reason and the message shown to the user.');
  if (adminId === userId) throw new HttpError(400, 'You cannot suspend your own account.');
  const email = await transaction(async client => {
    const user = (await client.query<{ email: string; status: string }>('select email::text, status from users where id = $1 for update', [userId])).rows[0];
    if (!user) throw new HttpError(404, 'User not found.');
    if (user.status === 'suspended') throw new HttpError(400, 'This account is already suspended.');
    await client.query(`update users set status = 'suspended' where id = $1`, [userId]);
    await client.query('update businesses set is_active = false, updated_at = now() where owner_id = $1', [userId]);
    await client.query(
      'insert into account_blocks (user_id, internal_reason, user_message, send_email, created_by) values ($1, $2, $3, $4, $5)',
      [userId, internalReason, userMessage, input.sendEmail, adminId],
    );
    return user.email;
  });
  if (input.sendEmail) {
    await accountEmail(email, `Your ${APP_NAME} account has been suspended`, 'Account Suspended',
      [userMessage, 'If you believe this is a mistake, you can submit an appeal with any supporting documents.'],
      { label: 'Submit an Appeal →', href: appUrl('/blocked') });
  }
}

export async function unsuspendUser(userId: string, note = '') {
  const email = await transaction(async client => {
    const user = (await client.query<{ email: string }>(`update users set status = 'active' where id = $1 and status = 'suspended' returning email::text`, [userId])).rows[0];
    if (!user) throw new HttpError(400, 'This account is not suspended.');
    await client.query('update businesses set is_active = true, updated_at = now() where owner_id = $1', [userId]);
    await client.query('update account_blocks set lifted_at = now() where user_id = $1 and lifted_at is null', [userId]);
    return user.email;
  });
  await accountEmail(email, `Your ${APP_NAME} account has been restored`, 'Account Restored',
    ['Good news — your account is active again and your business is back online.', ...(note ? [note] : [])],
    { label: 'Sign In →', href: appUrl('/login') });
}

/** Admin decision on an appeal: approve (restores the account), deny, or ask for more information. */
export async function decideAppeal(appealId: string, decision: 'approved' | 'denied' | 'info_requested', response: string) {
  const text = response.trim().slice(0, 2000);
  if (decision !== 'approved' && !text) throw new HttpError(400, 'Write a response for the user.');
  const [appeal] = await query<{ user_id: string; email: string; status: string }>(
    `update account_appeals a set status = $2, admin_response = $3, reviewed_at = now()
     from users u where a.id = $1 and u.id = a.user_id and a.status in ('pending', 'info_requested')
     returning a.user_id, u.email::text as email, a.status`,
    [appealId, decision, text],
  );
  if (!appeal) throw new HttpError(404, 'Appeal not found or already decided.');
  if (decision === 'approved') {
    await unsuspendUser(appeal.user_id, text);
  } else {
    await accountEmail(appeal.email, decision === 'denied' ? 'Your appeal was reviewed' : 'More information needed for your appeal',
      decision === 'denied' ? 'Appeal Denied' : 'Information Requested',
      [decision === 'denied' ? 'After review, your account will remain suspended.' : 'We need a bit more information to review your appeal.', text],
      decision === 'info_requested' ? { label: 'Reply to the Request →', href: appUrl('/blocked') } : undefined);
  }
}
