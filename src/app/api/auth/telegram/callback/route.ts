import { NextResponse } from 'next/server';
import { handleTelegramSignIn, verifyTelegramLoginData, type TelegramAuthData } from '@/lib/telegram-auth';
import { startSession } from '@/lib/auth';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const first_name = url.searchParams.get('first_name');
  const last_name = url.searchParams.get('last_name') || undefined;
  const username = url.searchParams.get('username') || undefined;
  const photo_url = url.searchParams.get('photo_url') || undefined;
  const auth_date = url.searchParams.get('auth_date');
  const hash = url.searchParams.get('hash');

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  if (!botToken) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Telegram Sign-In is not configured. Set TELEGRAM_BOT_TOKEN in your environment.')}`);
  }

  // Every field below, including hash, comes from the querystring — i.e. from whoever opened
  // this URL, not from Telegram. The hash check (verifyTelegramLoginData) is what proves
  // Telegram actually signed this data; without it, anyone could open this link with any id/
  // username they liked and be logged in as that person. There is no bypass for this check.
  if (!id || !hash || !auth_date) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('No Telegram user data provided.')}`);
  }

  const rawData: Record<string, string> = {};
  url.searchParams.forEach((val, key) => {
    rawData[key] = val;
  });

  if (!verifyTelegramLoginData(rawData, botToken)) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Telegram authentication signature verification failed.')}`);
  }

  try {
    const profile: TelegramAuthData = { id, first_name: first_name || 'Telegram User', last_name, username, photo_url, auth_date, hash };

    const { user } = await handleTelegramSignIn(profile);
    const { token, expires } = await startSession(user.id);

    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
    const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '') || 'http';
    const targetUrl = `${proto}://${host}/dashboard`;

    const response = NextResponse.redirect(targetUrl);
    response.cookies.set('fd_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: (process.env.APP_URL ?? '').startsWith('https://'),
      path: '/',
      expires,
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Telegram authentication failed';
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent(message)}`);
  }
}
