import { NextResponse } from 'next/server';
import { startSession } from '@/lib/auth';
import { appUrl } from '@/lib/email';
import { confirmEmail } from '@/lib/verification';

// Target of the "Confirm email address" link: activates the account, signs
// the client in and opens their appointments (APP_SPEC B4).
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  const userId = await confirmEmail(token);
  if (!userId) return NextResponse.redirect(appUrl('/portal/login?error=link'));
  await startSession(userId);
  return NextResponse.redirect(appUrl('/portal/appointments'));
}
