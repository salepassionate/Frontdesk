import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { getGoogleOAuthUrl, isGoogleAuthConfigured } from '@/lib/google-auth';

// Redirects the user to Google OAuth 2.0 consent screen
export async function GET(request: Request) {
  const url = new URL(request.url);
  const redirectUri = `${url.origin}/api/auth/google/callback`;

  if (!isGoogleAuthConfigured()) {
    // Return friendly error or redirect to login with query param
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Google Sign-In is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your environment.')}`);
  }

  const state = randomBytes(16).toString('hex');
  const targetUrl = getGoogleOAuthUrl(state, redirectUri);

  const cookieStore = await cookies();
  cookieStore.set('fd_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    path: '/',
    maxAge: 600, // 10 minutes
  });

  return NextResponse.redirect(targetUrl);
}
