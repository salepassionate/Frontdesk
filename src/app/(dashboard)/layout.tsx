import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { findBusiness } from '@/lib/api-server';
import { query } from '@/lib/db';
import { loadMenu } from '@/lib/menu';
import { ThemeSync } from '@/components/dashboard/ThemeSync';
import { DashboardProvider } from '@/components/dashboard/DashboardContext';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { Topbar } from '@/components/dashboard/Topbar';
import { NavDrawerProvider } from '@/components/dashboard/NavDrawer';
import { RoleGate } from '@/components/dashboard/RoleGate';
import { BusinessCopilot } from '@/components/dashboard/copilot/BusinessCopilot';
import { APP_NAME } from '@/constants';
import { brandStyle, cleanBrand } from '@/lib/brand';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.status === 'suspended') redirect('/blocked');
  const business = await findBusiness(user.id);
  const [counts] = business
    ? await query<{ notifications: string; inbox: string }>(
      `select (select count(*) from notifications where business_id = $1 and not is_read) as notifications,
              (select count(*) from telegram_chats where business_id = $1 and unread > 0) as inbox`,
      [business.id],
    )
    : [{ notifications: '0', inbox: '0' }];

  const menu = business ? await loadMenu(business.id) : [];
  const [brandRow] = business ? await query<{ brand: unknown }>('select brand from businesses where id = $1', [business.id]) : [];
  const brand = cleanBrand(brandRow?.brand);

  return (
    <DashboardProvider value={{
      user: { email: user.email, full_name: user.full_name },
      business: business && {
        id: business.id, name: business.name, slug: business.slug, plan: business.plan, industry_id: business.industry_id,
        currency: business.currency, role: business.role, custom_terms: business.custom_terms,
      },
      unreadNotifications: Number(counts.notifications),
      unreadInbox: Number(counts.inbox),
      menu,
      brand,
    }}>
      <NavDrawerProvider>
      <ThemeSync theme={brand.theme} vars={brandStyle(brand)} />
      {/* data-theme + the validated --accent* variables restyle everything inside (globals.css). */}
      <div data-theme={brand.theme} style={brandStyle(brand)} className="flex min-h-screen bg-ink-900 text-gray-100">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          {business && !business.is_active && (
            <div role="alert" className="border-b border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-400 sm:px-6">
              Your business has been deactivated by the {APP_NAME} team — your storefront, widgets, website and AI agent are offline. Contact support to restore it.
            </div>
          )}
          <main className="min-w-0 flex-1 p-3 pb-24 sm:p-6 sm:pb-28"><RoleGate>{children}</RoleGate></main>
          <BusinessCopilot />
        </div>
      </div>
      </NavDrawerProvider>
    </DashboardProvider>
  );
}
