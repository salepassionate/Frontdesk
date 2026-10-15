import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { findBusiness } from '@/lib/api-server';
import { query } from '@/lib/db';
import { DashboardProvider } from '@/components/dashboard/DashboardContext';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { Topbar } from '@/components/dashboard/Topbar';
import { APP_NAME } from '@/constants';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.status === 'suspended') redirect('/blocked');
  const business = await findBusiness(user.id);
  const unread = business
    ? (await query<{ count: string }>('select count(*) from notifications where business_id = $1 and not is_read', [business.id]))[0].count
    : '0';

  return (
    <DashboardProvider value={{
      user: { email: user.email, full_name: user.full_name },
      business: business && { id: business.id, name: business.name, slug: business.slug, plan: business.plan, industry_id: business.industry_id, currency: business.currency },
      unreadNotifications: Number(unread),
    }}>
      <div className="flex min-h-screen bg-ink-900">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          {business && !business.is_active && (
            <div role="alert" className="border-b border-crimson/30 bg-crimson/10 px-6 py-2.5 text-sm text-crimson-bright">
              Your business has been deactivated by the {APP_NAME} team — your storefront, widgets, website and AI agent are offline. Contact support to restore it.
            </div>
          )}
          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </DashboardProvider>
  );
}
