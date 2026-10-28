import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { exchangeGoogleCode, fetchGoogleProfile, handleGoogleSignIn } from '@/lib/google-auth';
import { startSession } from '@/lib/auth';

// Google OAuth 2.0 callback
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  if (error) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent(`Google Sign-In was cancelled or failed (${error})`)}`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Missing authorization code or state from Google.')}`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get('fd_oauth_state')?.value;
  cookieStore.delete('fd_oauth_state');

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Invalid OAuth state. Please try signing in again.')}`);
  }

  try {
    const redirectUri = `${url.origin}/api/auth/google/callback`;
    const accessToken = await exchangeGoogleCode(code, redirectUri);
    const profile = await fetchGoogleProfile(accessToken);
    const { user } = await handleGoogleSignIn(profile);

    await startSession(user.id);

    return NextResponse.redirect(`${url.origin}/dashboard`);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google authentication failed';
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent(message)}`);
  }
}
