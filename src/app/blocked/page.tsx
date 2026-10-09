import { redirect } from 'next/navigation';
import { BlockedView } from '@/components/auth/BlockedView';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Suspended account page (APP_SPEC G13 — designed by us; the video only names it).
export default async function BlockedPage() {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.status !== 'suspended') redirect('/dashboard');
  return <BlockedView />;
}
