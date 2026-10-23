import { createHash, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { HttpError, type BusinessRow } from './api-server';
import { hashPassword, type User } from './auth';
import { query, transaction } from './db';
import { appUrl, renderEmail, sendEmail } from './email';
import { ROLE_LABELS, STAFF_ROLES, type Role } from '@/constants';

// Server-only. Staff of a business (db/staff.sql): the owner invites managers and
// salespeople by email; an invite link lets them set a password and join.

export const MAX_MEMBERS = 20;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Random code a person sends to the shop's bot ("/owner CODE", "/staff CODE") to link their Telegram. */
export function linkCode(length = 10) {
  let code = '';
  while (code.length < length) {
    // 248 = 4 × 62: skipping higher bytes keeps every character equally likely.
    for (const byte of randomBytes(length * 2)) if (byte < 248 && code.length < length) code += ALPHABET[byte % 62];
  }
  return code;
}

export function hashInviteToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function staffRole(value: unknown): Exclude<Role, 'owner'> {
  if (!(STAFF_ROLES as readonly unknown[]).includes(value)) throw new HttpError(400, 'Choose Manager or Salesperson.');
  return value as Exclude<Role, 'owner'>;
}

export type TeamMember = {
  id: string | null; user_id: string; full_name: string; email: string; role: Role;
  telegram_linked: boolean; telegram_link_code: string; is_active: boolean; created_at: string;
};

export async function listTeam(businessId: string) {
  const [owner, members, invites] = await Promise.all([
    query<TeamMember>(
      `select null::uuid as id, u.id as user_id, u.full_name, u.email::text as email, 'owner' as role,
              b.telegram_owner_chat_id is not null as telegram_linked, '' as telegram_link_code, true as is_active, b.created_at
       from businesses b join users u on u.id = b.owner_id where b.id = $1`,
      [businessId],
    ),
    query<TeamMember>(
      `select m.id, u.id as user_id, u.full_name, u.email::text as email, m.role, m.telegram_chat_id is not null as telegram_linked,
              m.telegram_link_code, m.is_active, m.created_at
       from business_members m join users u on u.id = m.user_id where m.business_id = $1 order by m.is_active desc, m.created_at`,
      [businessId],
    ),
    query(
      `select id, email::text as email, full_name, role, expires_at, created_at from staff_invites
       where business_id = $1 and accepted_at is null and expires_at > now() order by created_at desc`,
      [businessId],
    ),
  ]);
  return { members: [...owner, ...members], invites };
}

async function assertRoom(client: PoolClient, businessId: string) {
  const [{ count }] = (await client.query<{ count: number }>(
    `select ((select count(*) from business_members where business_id = $1 and is_active)
          + (select count(*) from staff_invites where business_id = $1 and accepted_at is null and expires_at > now()))::int as count`,
    [businessId],
  )).rows;
  if (count >= MAX_MEMBERS) throw new HttpError(400, `A business can have up to ${MAX_MEMBERS} staff members (including pending invites).`);
}

function inviteEmail(to: string, business: string, role: Role, name: string, button: { label: string; href: string }, paragraphs: string[]) {
  return sendEmail({
    to, subject: `You're invited to join ${business}`,
    ...renderEmail({
      heading: 'Join the team', business, greeting: name ? `Hi ${name},` : undefined,
      paragraphs, details: [['Business', business], ['Role', ROLE_LABELS[role]]], button,
    }),
  });
}

/**
 * Invite by email. Someone who already has an account (and no business of their
 * own) is added at once; anyone else gets a link that is valid for 7 days.
 */
export async function inviteStaff(business: BusinessRow, inviter: User, body: Record<string, unknown>) {
  const email = String(body.email ?? '').trim().toLowerCase();
  const fullName = String(body.full_name ?? '').trim().slice(0, 120);
  const role = staffRole(body.role);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'Enter a valid email address.');

  const result = await transaction(async client => {
    // One invite at a time per business: two owners' clicks can't both pass the limit.
    await client.query('select id from businesses where id = $1 for update', [business.id]);
    const user = (await client.query<{ id: string; full_name: string; status: string; owns: boolean; member_of: string | null }>(
      `select u.id, u.full_name, u.status, exists (select 1 from businesses b where b.owner_id = u.id) as owns,
              (select m.business_id from business_members m where m.user_id = u.id) as member_of
       from users u where u.email = $1`,
      [email],
    )).rows[0];
    if (user) {
      if (user.owns) throw new HttpError(409, 'This email belongs to a business owner. They need a separate email to join your team.');
      if (user.status !== 'active') throw new HttpError(409, 'This account is suspended.');
      if (user.member_of && user.member_of !== business.id) throw new HttpError(409, 'This person already works for another business.');
      if (user.member_of) {
        const [member] = (await client.query<{ is_active: boolean }>(
          'select is_active from business_members where user_id = $1', [user.id],
        )).rows;
        if (member.is_active) throw new HttpError(409, 'This person is already on your team.');
        await assertRoom(client, business.id);
        await client.query('update business_members set is_active = true, role = $2 where user_id = $1', [user.id, role]);
      } else {
        await assertRoom(client, business.id);
        await client.query('insert into business_members (business_id, user_id, role) values ($1, $2, $3)', [business.id, user.id, role]);
      }
      return { added: true as const, name: user.full_name || fullName };
    }
    // A new invite replaces an earlier pending one for the same email.
    await client.query('delete from staff_invites where business_id = $1 and email = $2 and accepted_at is null', [business.id, email]);
    await assertRoom(client, business.id);
    const token = randomBytes(24).toString('base64url');
    await client.query(
      'insert into staff_invites (business_id, email, full_name, role, token_hash, invited_by) values ($1, $2, $3, $4, $5, $6)',
      [business.id, email, fullName, role, hashInviteToken(token), inviter.id],
    );
    return { added: false as const, token };
  });

  if (result.added) {
    const emailed = await inviteEmail(email, business.name, role, result.name, { label: 'Sign In →', href: appUrl('/login') }, [
      `${inviter.full_name || 'The owner'} added you to ${business.name}.`,
      'Sign in with your existing account to open the dashboard.',
    ]);
    return { added: true, emailed, invite_url: null };
  }
  const inviteUrl = appUrl(`/invite/${result.token}`);
  const emailed = await inviteEmail(email, business.name, role, fullName, { label: 'Accept Invitation →', href: inviteUrl }, [
    `${inviter.full_name || 'The owner'} invited you to work in ${business.name}.`,
    'Open the link to set your password. It is valid for 7 days.',
  ]);
  return { added: false, emailed, invite_url: inviteUrl };
}

export type InviteInfo = {
  id: string; business_id: string; business: string; email: string; full_name: string; role: Role;
  status: 'valid' | 'expired' | 'accepted' | 'unavailable';
};

export async function inviteByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [invite] = await query<InviteInfo>(
    `select i.id, i.business_id, b.name as business, i.email::text as email, i.full_name, i.role,
            case when i.accepted_at is not null then 'accepted' when i.expires_at <= now() then 'expired'
                 when not b.is_active then 'unavailable' else 'valid' end as status
     from staff_invites i join businesses b on b.id = i.business_id where i.token_hash = $1`,
    [hashInviteToken(token)],
  );
  return invite ?? null;
}

/** Creates the invited person's account and membership; returns their user id. */
export async function acceptInvite(body: Record<string, unknown>) {
  const token = String(body.token ?? '');
  const fullName = String(body.full_name ?? '').trim();
  const password = body.password;
  if (fullName.length < 2 || fullName.length > 120) throw new HttpError(400, 'Enter your full name.');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new HttpError(400, 'Password must be at least 8 characters.');
  const invite = await inviteByToken(token);
  if (!invite) throw new HttpError(404, 'This invitation link is not valid.');
  const passwordHash = await hashPassword(password);
  return transaction(async client => {
    const current = (await client.query<{ accepted: boolean; expired: boolean; active: boolean }>(
      `select i.accepted_at is not null as accepted, i.expires_at <= now() as expired, b.is_active as active
       from staff_invites i join businesses b on b.id = i.business_id where i.id = $1 for update of i`,
      [invite.id],
    )).rows[0];
    if (!current || current.accepted) throw new HttpError(409, 'This invitation has already been used. Sign in instead.');
    if (current.expired) throw new HttpError(410, 'This invitation has expired. Ask the shop owner for a new one.');
    if (!current.active) throw new HttpError(403, 'This business is not available right now.');
    const existing = await client.query('select 1 from users where email = $1', [invite.email]);
    if (existing.rows.length) {
      throw new HttpError(409, 'You already have an account with this email. Sign in, and ask the shop owner to add you by email.');
    }
    const { rows: [user] } = await client.query<{ id: string }>(
      'insert into users (email, password_hash, full_name, email_verified) values ($1, $2, $3, true) returning id',
      [invite.email, passwordHash, fullName],
    );
    await client.query('insert into business_members (business_id, user_id, role) values ($1, $2, $3)', [invite.business_id, user.id, invite.role]);
    await client.query('update staff_invites set accepted_at = now() where id = $1', [invite.id]);
    return user.id;
  });
}

/** A staff row of this business (not the owner), or 404. */
export async function teamMember(businessId: string, memberId: string) {
  const [member] = await query<{ id: string; user_id: string; role: Role; is_active: boolean }>(
    'select id, user_id, role, is_active from business_members where id = $1 and business_id = $2', [memberId, businessId],
  );
  if (!member) throw new HttpError(404, 'Team member not found.');
  return member;
}

/** Chats a person was handling go back to the AI when they leave or are switched off. */
export function releaseChats(businessId: string, userId: string) {
  return query(
    'update telegram_chats set handled_by = null, ai_paused_until = null where business_id = $1 and handled_by = $2', [businessId, userId],
  );
}
