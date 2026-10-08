import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { findBusiness } from '@/lib/api-server';
import { PortalSidebar } from '@/components/portal/PortalSidebar';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/portal/login?redirect=%2Fportal');
  if (user.status === 'suspended') redirect('/blocked');
  const ownsBusiness = Boolean(await findBusiness(user.id));
  return (
    <div className="flex min-h-screen bg-ink-900">
      <PortalSidebar email={user.email} name={user.full_name} ownsBusiness={ownsBusiness} />
      <main className="min-w-0 flex-1 p-8">{children}</main>
    </div>
  );
}
