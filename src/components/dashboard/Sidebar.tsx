'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Activity, Building2, ChevronRight, LogOut, X } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, initials } from '@/lib/utils';
import { APP_NAME, ROLE_LABELS } from '@/constants';
import { isActive, resolveNav, type NavItem } from './nav';
import { useDashboard } from './DashboardContext';
import { useNavDrawer } from './NavDrawer';

/**
 * Product mark. With `name`/`logo` (a shop's branding) it shows those instead of the CallFlow
 * wordmark and keeps only a small "powered by" caption.
 */
export function BrandMark({ caption = 'AI PLATFORM', name, logo }: { caption?: string; name?: string; logo?: string }) {
  const branded = Boolean(name || logo);
  const [first, second] = APP_NAME.replace(' AI', '').match(/[A-Z][a-z]+/g) ?? ['Call', 'Flow'];
  return (
    <div className="flex min-w-0 items-center gap-3">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-ink-800 object-contain" />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-crimson text-white shadow-glow-sm">
          <Building2 className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0 leading-tight">
        {name ? (
          <div className="truncate text-[15px] font-bold text-white">{name}</div>
        ) : logo ? null : (
          <div className="text-[15px] font-bold text-white">{first}<span className="text-crimson-bright">{second}</span> AI</div>
        )}
        <div className="text-[10px] font-semibold tracking-[0.18em] text-muted">
          {branded ? `POWERED BY ${APP_NAME.replace(' AI', '').toUpperCase()}` : caption}
        </div>
      </div>
    </div>
  );
}

function NavLink({ item, nested = false }: { item: NavItem; nested?: boolean }) {
  const pathname = usePathname();
  const { terms, unreadNotifications, unreadInbox } = useDashboard();
  const badge = item.badge === 'notifications' ? unreadNotifications : item.badge === 'inbox' ? unreadInbox : 0;
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href}
      className={cn(
        'group relative flex items-center gap-3 rounded-[10px] border px-3 py-2.5 text-[13px] transition lg:py-2',
        nested && 'ml-6 py-2 lg:py-1.5',
        active ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-transparent text-gray-400 hover:bg-white/5 hover:text-gray-200',
      )}>
      {active && <span className="absolute -left-3 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-crimson-bright" />}
      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-crimson-bright' : 'text-gray-500 group-hover:text-gray-300')} />
      <span className="flex-1 truncate">{item.label(terms)}</span>
      {item.children && <ChevronRight className="h-3.5 w-3.5 text-gray-500" />}
      {badge > 0 && <span className="rounded-full bg-crimson px-1.5 text-[10px] font-bold text-white">{badge}</span>}
    </Link>
  );
}

export function Sidebar() {
  const router = useRouter();
  const { business, menu, brand } = useDashboard();
  const drawer = useNavDrawer();

  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/login');
  }

  return (
    <>
      {/* Phone: the sidebar is an off-canvas drawer opened from the Topbar's menu button. */}
      {drawer.open && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => drawer.setOpen(false)} aria-hidden="true" />}
    <aside id="app-sidebar" aria-label="Main navigation"
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex h-dvh w-[270px] max-w-[85vw] shrink-0 flex-col border-r border-ink-700 bg-sidebar-gradient transition-[transform,visibility] duration-200',
        'lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-[245px] lg:max-w-none lg:translate-x-0 lg:visible',
        drawer.open ? 'translate-x-0' : '-translate-x-full invisible',
      )}>
      <div className="flex items-center justify-between gap-2 px-5 pb-4 pt-5">
        <BrandMark name={brand.display_name || (brand.logo_url ? business?.name : undefined)} logo={brand.logo_url || undefined} />
        <button type="button" onClick={() => drawer.setOpen(false)} aria-label="Close menu"
          className="-mr-2 rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>
      {business && (
        <div className="mx-4 mb-3 flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-800/80 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-crimson to-purple-600 text-xs font-bold text-white">
            {initials(business.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">{business.name}</div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className={cn('rounded border px-1.5 text-[9px] font-bold tracking-wider',
                business.plan === 'free' ? 'border-gray-500 text-gray-400' : 'border-crimson text-crimson-bright')}>
                {business.plan.toUpperCase()}
              </span>
              {business.role !== 'owner' && <span className="text-[10px] text-muted">{ROLE_LABELS[business.role]}</span>}
              <span className="h-1.5 w-1.5 rounded-full bg-crimson-bright" />
            </div>
          </div>
          <Activity className="h-4 w-4 text-crimson-bright" />
        </div>
      )}
      <nav className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        {resolveNav(business?.role ?? 'owner', menu).map(group => (
          <div key={group.label}>
            <div className="label-caps mb-2 px-3 text-[10px]">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map(item => (
                <div key={item.href}>
                  <NavLink item={item} />
                  {item.children?.map(child => <NavLink key={child.href} item={child} nested />)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <button onClick={() => void signOut()}
        className="mx-4 mb-4 flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] lg:py-2 text-gray-400 transition hover:bg-white/5 hover:text-white">
        <LogOut className="h-4 w-4" /> Sign Out
      </button>
    </aside>
    </>
  );
}
