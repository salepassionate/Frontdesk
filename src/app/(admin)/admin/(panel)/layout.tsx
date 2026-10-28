import { redirect } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/auth';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { BusinessCopilot } from '@/components/dashboard/copilot/BusinessCopilot';
import { initials } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  if (!isAdmin(user)) redirect('/dashboard');
  return (
    <div className="flex min-h-screen bg-ink-900">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-end gap-3 border-b border-ink-700 bg-ink-900/90 px-6 backdrop-blur">
          <span className="flex items-center gap-2 text-xs text-gray-400"><span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" />Platform Admin</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-[11px] font-bold text-white">{initials(user.email.split('@')[0])}</span>
          <span className="text-xs text-gray-300">{user.email}</span>
        </header>
        <main className="flex-1 p-6">{children}</main>
        <BusinessCopilot />
      </div>
    </div>
  );
}
