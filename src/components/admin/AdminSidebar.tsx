'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3, Bot, Building2, Calendar, CreditCard, LayoutDashboard, Layers, LogOut, MessageSquare, Package,
  Scale, Settings, ShieldCheck, Sparkles, Users, type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { BRAND } from '@/config/brand';

// Admin panel navigation (docs/APP_SPEC.md G0).
const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/businesses', label: 'Businesses', icon: Building2 },
  { href: '/admin/subscriptions', label: 'Subscriptions', icon: Sparkles },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/agents', label: 'AI Agents', icon: Bot },
  { href: '/admin/calls', label: 'Calls', icon: MessageSquare },
  { href: '/admin/appointments', label: 'Appointments', icon: Calendar },
  { href: '/admin/catalog', label: 'Catalog', icon: Package },
  { href: '/admin/templates', label: 'Industry Templates', icon: Layers },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/appeals', label: 'Appeals', icon: Scale },
  { href: '/admin/system', label: 'System', icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/');
  }
  return (
    <aside className="sticky top-0 flex h-screen w-[240px] shrink-0 flex-col border-r border-ink-700 bg-ink-850">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/20 text-brand-bright"><ShieldCheck className="h-5 w-5" /></span>
        <div><div className="text-sm font-bold text-white">{BRAND.adminTitle}{BRAND.amharicName && ` (${BRAND.amharicName})`}</div><div className="text-[10px] font-semibold tracking-[0.18em] text-brand-bright">PLATFORM CONTROL</div></div>
      </div>
      <div className="label-caps px-6 pb-2 text-[10px]">NAVIGATION</div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href}
              className={cn('flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13px] transition',
                active ? 'bg-brand/15 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200')}>
              <Icon className={cn('h-4 w-4', active ? 'text-brand-bright' : 'text-gray-500')} />{label}
            </Link>
          );
        })}
      </nav>
      <button onClick={() => void signOut()} className="m-3 flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13px] text-gray-400 hover:bg-white/5 hover:text-white">
        <LogOut className="h-4 w-4" /> Sign Out
      </button>
    </aside>
  );
}
