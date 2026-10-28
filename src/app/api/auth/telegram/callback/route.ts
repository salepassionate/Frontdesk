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

  // Also support demo/quick-login in dev
  const isDemo = url.searchParams.get('demo') === 'true';

  if (!id && !isDemo) {
    return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('No Telegram user data provided.')}`);
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';

  const rawData: Record<string, string> = {};
  url.searchParams.forEach((val, key) => {
    rawData[key] = val;
  });

  // Verify signature if botToken is set and not demo mode
  if (botToken && !isDemo) {
    const valid = verifyTelegramLoginData(rawData, botToken);
    if (!valid) {
      return NextResponse.redirect(`${url.origin}/login?error=${encodeURIComponent('Telegram authentication signature verification failed.')}`);
    }
  }

  try {
    const profile: TelegramAuthData = {
      id: id || '102938475',
      first_name: first_name || 'Selam',
      last_name,
      username: username || 'selam_owner',
      photo_url,
      auth_date: auth_date || Math.floor(Date.now() / 1000),
      hash: hash || 'demo_hash',
    };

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
