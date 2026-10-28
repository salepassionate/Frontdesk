import type { PoolClient } from 'pg';
import { transaction } from './db';
import { createBusiness } from './business';
import { HttpError } from './api-server';
import { type GoogleUserProfile, isGoogleAuthConfigured, getGoogleOAuthUrl } from './google-auth-core';

export { type GoogleUserProfile, isGoogleAuthConfigured, getGoogleOAuthUrl };

// Server-only Google OAuth 2.0 helper.

export async function exchangeGoogleCode(code: string, redirectUri: string): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new HttpError(500, 'Google OAuth credentials not configured on server.');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new HttpError(400, data.error_description || 'Failed to exchange authorization code with Google.');
  }

  return data.access_token as string;
}

export async function fetchGoogleProfile(accessToken: string): Promise<GoogleUserProfile> {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.sub || !data.email) {
    throw new HttpError(400, 'Failed to fetch user profile from Google.');
  }

  return data as GoogleUserProfile;
}

export async function handleGoogleSignIn(profile: GoogleUserProfile) {
  const email = profile.email.toLowerCase().trim();
  const googleId = profile.sub;
  const fullName = profile.name?.trim() || email.split('@')[0];
  const avatarUrl = profile.picture || '';

  return transaction(async (client: PoolClient) => {
    // 1. Look up existing user by google_id or by email
    const { rows: existing } = await client.query<{ id: string; email: string; full_name: string; status: 'active' | 'suspended'; google_id: string | null }>(
      'select id, email, full_name, status, google_id from users where google_id = $1 or email = $2 limit 1',
      [googleId, email],
    );

    if (existing.length > 0) {
      const user = existing[0];
      if (user.status === 'suspended') throw new HttpError(403, 'Your account is suspended.');

      // Update google_id and email_verified if not already set
      await client.query(
        `update users
         set google_id = $1, email_verified = true,
             avatar_url = case when avatar_url = '' then $2 else avatar_url end,
             last_sign_in_at = now()
         where id = $3`,
        [googleId, avatarUrl, user.id],
      );

      return { user, isNew: false };
    }

    // 2. New user: insert user record
    const { rows: created } = await client.query<{ id: string; email: string; full_name: string; status: 'active' | 'suspended' }>(
      `insert into users (email, full_name, google_id, auth_provider, email_verified, avatar_url, last_sign_in_at)
       values ($1, $2, $3, 'google', true, $4, now())
       returning id, email, full_name, status`,
      [email, fullName, googleId, avatarUrl],
    );

    const newUser = created[0];

    // Automatically create a tenant business with auto-seeding
    await createBusiness(client, newUser.id, `${fullName}'s Business`, 'other', email);

    return { user: newUser, isNew: true };
  });
}
