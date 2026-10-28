'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ChevronDown, Home, Menu, Search } from 'lucide-react';
import { IconTile } from '@/components/ui/IconTile';
import { initials } from '@/lib/utils';
import { pageFor } from './nav';
import { useDashboard } from './DashboardContext';
import { useNavDrawer } from './NavDrawer';

// Retail/shop businesses sell a catalog by chat, not by appointment — their owners have
// no routine reason to visit the customer-facing portal from their own dashboard.
const SHOP_INDUSTRIES = new Set(['fragrance', 'retail']);

/** ~64px top bar: page icon + title/subtitle; search, bell, account pill. Jarvis has its
 * own single floating entry point (BusinessCopilot) — it is not duplicated up here. */
export function Topbar() {
  const pathname = usePathname();
  const { business, user, terms, unreadNotifications } = useDashboard();
  const drawer = useNavDrawer();
  const page = pageFor(pathname);
  const name = business?.name ?? 'My Business';
  const isShop = Boolean(business && SHOP_INDUSTRIES.has(business.industry_id));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-ink-700 bg-ink-900/90 px-3 backdrop-blur sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" onClick={drawer.toggle} aria-label="Open menu" aria-controls="app-sidebar" aria-expanded={drawer.open}
          className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-field text-gray-300 transition hover:bg-ink-800 hover:text-white lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <IconTile icon={page.icon} tint="red" className="max-sm:hidden" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold text-white">{page.title(terms)}</h1>
          <p className="hidden truncate text-xs text-muted sm:block">{page.subtitle(terms)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        {!isShop && (
          <Link href="/portal/appointments"
            className="hidden items-center gap-2 rounded-field border border-ink-700 bg-ink-800 px-3 py-1.5 text-xs font-medium text-gray-300 transition hover:border-ink-500 hover:text-white md:inline-flex">
            <Home className="h-3.5 w-3.5" /> Client Portal
          </Link>
        )}
        <label className="hidden items-center gap-2 rounded-field border border-ink-700 bg-ink-800 px-3 py-1.5 text-xs text-gray-500 lg:flex">
          <Search className="h-3.5 w-3.5" />
          <input placeholder="Search..." className="w-36 bg-transparent text-gray-200 outline-none placeholder:text-gray-500" />
          <span className="rounded border border-ink-600 px-1 text-[10px]">⌘K</span>
        </label>
        <Link href="/dashboard/notifications" aria-label="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-field text-gray-400 sm:h-auto sm:w-auto sm:p-2 transition hover:bg-ink-800 hover:text-white">
          <Bell className="h-[18px] w-[18px]" />
          {unreadNotifications > 0 && (
            <span className="absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-crimson px-1 text-center text-[10px] font-bold leading-4 text-white">
              {unreadNotifications}
            </span>
          )}
        </Link>
        <button className="flex items-center gap-2 rounded-full bg-gradient-to-r from-crimson-dark/60 to-crimson-night/80 py-1 pl-1 pr-1 text-xs font-medium text-white sm:pr-3"
          title={user.email}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-crimson text-[10px] font-bold">{initials(name)}</span>
          <span className="hidden max-w-[120px] truncate sm:inline">{name}</span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-gray-300 sm:block" />
        </button>
      </div>
    </header>
  );
}
