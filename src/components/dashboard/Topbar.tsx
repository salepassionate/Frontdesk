'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, ChevronDown, Home, Menu, Mic, Search, Sparkles } from 'lucide-react';
import { IconTile } from '@/components/ui/IconTile';
import { BRAND } from '@/config/brand';
import { initials } from '@/lib/utils';
import { pageFor } from './nav';
import { useDashboard } from './DashboardContext';
import { useNavDrawer } from './NavDrawer';

/** ~64px top bar: page icon + title/subtitle; Client Portal, search, bell, account pill. */
export function Topbar() {
  const pathname = usePathname();
  const { business, user, terms, unreadNotifications } = useDashboard();
  const drawer = useNavDrawer();
  const page = pageFor(pathname);
  const name = business?.name ?? 'My Business';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-ink-700 bg-ink-900/90 px-3 backdrop-blur sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" onClick={drawer.toggle} aria-label="Open menu" aria-controls="app-sidebar" aria-expanded={drawer.open}
          className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-field text-gray-300 transition hover:bg-ink-800 hover:text-white lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <IconTile icon={page.icon} tint="green" className="max-sm:hidden" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold text-white">{page.title(terms)}</h1>
          <p className="hidden truncate text-xs text-muted sm:block">{page.subtitle(terms)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('open-copilot', { detail: { voice: true } }))}
          className="flex items-center gap-1.5 rounded-field border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 shadow-sm transition hover:bg-cyan-500/25 hover:border-cyan-400"
          title="Open AI Receptionist Live Voice Call (LiveKit WebRTC)"
        >
          <Mic className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
          <span>AI Voice Call</span>
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('open-copilot'))}
          className="hidden sm:flex items-center gap-1.5 rounded-field border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 shadow-sm transition hover:bg-emerald-500/25 hover:border-emerald-400"
        >
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          <span>{BRAND.copilotName}</span>
        </button>
        <Link href="/portal/appointments"
          className="hidden items-center gap-2 rounded-field border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-400 transition hover:bg-blue-500/20 md:inline-flex">
          <Home className="h-3.5 w-3.5" /> Client Portal
        </Link>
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
