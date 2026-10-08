'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calendar, ChevronRight, CreditCard, Headset, Home, LayoutDashboard, LogOut, MessageCircleQuestion,
  ShoppingBag, Store, User, type LucideIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@/constants';

// Client portal sidebar (docs/APP_SPEC.md F0).
const ITEMS: { href: string; title: string; subtitle: string; icon: LucideIcon }[] = [
  { href: '/portal/purchases', title: 'My Purchases', subtitle: 'Items you have purchased', icon: ShoppingBag },
  { href: '/portal/appointments', title: 'My Appointments', subtitle: 'Scheduled appointments', icon: Calendar },
  { href: '/portal/bookings', title: 'My Bookings', subtitle: 'Deposit bookings', icon: CreditCard },
  { href: '/portal/inquiries', title: 'My Inquiries', subtitle: 'Questions & agent replies', icon: MessageCircleQuestion },
  { href: '/portal/support', title: 'Support', subtitle: 'Get help from the business', icon: Headset },
  { href: '/catalog', title: 'Browse Catalog', subtitle: 'Shop services & products', icon: Store },
];

function Row({ href, title, subtitle, icon: Icon, active, onClick }: {
  href?: string; title: string; subtitle: string; icon: LucideIcon; active?: boolean; onClick?: () => void;
}) {
  const inner = (
    <>
      {active && <span className="absolute -left-4 top-1/2 h-8 w-[3px] -translate-y-1/2 rounded-r bg-crimson-bright" />}
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
        active ? 'bg-crimson/20 text-crimson-bright' : 'bg-ink-750 text-gray-400')}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[13px] font-medium text-gray-100">{title}</span>
        <span className="block truncate text-[11px] text-muted">{subtitle}</span>
      </span>
      {active && <ChevronRight className="h-4 w-4 text-crimson-bright" />}
    </>
  );
  const className = cn('relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition',
    active ? 'bg-crimson/10' : 'hover:bg-white/5');
  return href
    ? <Link href={href} className={className}>{inner}</Link>
    : <button type="button" onClick={onClick} className={className}>{inner}</button>;
}

export function PortalSidebar({ email, name, ownsBusiness }: { email: string; name: string; ownsBusiness: boolean }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/');
  }

  return (
    <aside className="sticky top-0 flex h-screen w-[270px] shrink-0 flex-col border-r border-ink-700 bg-ink-850 px-4 py-5">
      <div className="mb-5 flex items-center gap-3 px-1">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-crimson text-white"><Home className="h-5 w-5" /></span>
        <div><div className="text-sm font-bold text-white">My Account</div><div className="text-[11px] text-muted">{APP_NAME}</div></div>
      </div>
      <div className="mb-5 flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-800 p-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-crimson text-sm font-bold text-white">
          {(name || email)[0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-white">{name || email}</div>
          <div className="text-[11px] text-muted">Client Account</div>
        </div>
        <User className="h-4 w-4 text-gray-500" />
      </div>
      <div className="label-caps mb-2 px-1 text-[10px]">MY ACCOUNT</div>
      <nav className="flex-1 space-y-1 overflow-y-auto">
        {ITEMS.map(item => <Row key={item.href} {...item} active={pathname === item.href} />)}
      </nav>
      <div className="space-y-1 border-t border-ink-700 pt-3">
        {ownsBusiness && <Row href="/dashboard" title="Agent Dashboard" subtitle="Switch to your business dashboard" icon={LayoutDashboard} />}
        <Row title="Sign Out" subtitle="End your session" icon={LogOut} onClick={() => void signOut()} />
      </div>
    </aside>
  );
}
