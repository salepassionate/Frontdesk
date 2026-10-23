import {
  BadgePercent, BarChart3, Bell, Bot, Calendar, CalendarDays, ClipboardList, Code2, Download, Globe, Headset, Inbox, Lightbulb,
  KanbanSquare, Megaphone, LayoutGrid, MessageSquare, Package, Settings, ShoppingBag, Sparkles, Store, TrendingUp, UserCog, UserPlus, Users, Wand2, type LucideIcon,
} from 'lucide-react';
import type { IndustryTerms, Role } from '@/constants';

// Single source for the business dashboard's sidebar and top-bar titles
// (docs/APP_SPEC.md §3.C, C0–C22). Labels can depend on industry terms.

export type NavItem = {
  href: string;
  label: (terms: IndustryTerms) => string;
  title: (terms: IndustryTerms) => string;
  subtitle: (terms: IndustryTerms) => string;
  icon: LucideIcon;
  children?: NavItem[];
  badge?: 'notifications' | 'inbox';
  /** Who sees it; without it the owner and managers. The API checks the role again. */
  roles?: Role[];
};

const fixed = (text: string) => () => text;
const EVERYONE: Role[] = ['owner', 'manager', 'sales'];
const OWNER: Role[] = ['owner'];

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'OPERATIONS',
    items: [
      { href: '/dashboard', roles: EVERYONE, icon: LayoutGrid, label: fixed('Overview'), title: fixed('Overview'), subtitle: fixed('Business performance at a glance') },
      { href: '/dashboard/results', icon: TrendingUp, label: fixed('Results'), title: fixed('Results'), subtitle: fixed('What your AI salesperson achieved') },
      { href: '/dashboard/analytics', icon: BarChart3, label: fixed('Analytics'), title: fixed('Analytics'), subtitle: fixed('Performance insights & trends') },
      { href: '/dashboard/catalog', roles: EVERYONE, icon: Package, label: fixed('Catalog'), title: fixed('Catalog'), subtitle: fixed('Manage your catalog items') },
      { href: '/dashboard/promotions', icon: BadgePercent, label: fixed('Promotions'), title: fixed('Promotions'), subtitle: fixed('Discounts your AI offers on Telegram') },
      { href: '/dashboard/campaigns', icon: Megaphone, label: fixed('Campaigns'), title: fixed('Campaigns'), subtitle: fixed('Messages to buyers who said yes to updates') },
      { href: '/dashboard/storefront', icon: Store, label: fixed('Storefront'), title: fixed('Storefront'), subtitle: fixed('Online inquiries, bookings & orders') },
      { href: '/dashboard/orders', roles: EVERYONE, icon: ShoppingBag, label: fixed('Orders'), title: fixed('Orders'), subtitle: fixed('Purchase orders from customers') },
      { href: '/dashboard/inbox', roles: EVERYONE, icon: Inbox, label: fixed('Inbox'), title: fixed('Inbox'), subtitle: fixed('Telegram chats — watch the AI or answer yourself'), badge: 'inbox' },
      { href: '/dashboard/conversations', roles: EVERYONE, icon: MessageSquare, label: fixed('Call Log'), title: fixed('Call Log'), subtitle: fixed('Client call history and transcripts') },
      { href: '/dashboard/pipeline', roles: EVERYONE, icon: KanbanSquare, label: fixed('Pipeline'), title: fixed('Sales Pipeline'), subtitle: fixed('Every buyer, where they came from and what happens next') },
      { href: '/dashboard/leads', roles: EVERYONE, icon: UserPlus, label: fixed('Leads'), title: fixed('Leads'), subtitle: fixed('AI-captured leads from call conversations') },
      {
        href: '/dashboard/appointments', roles: EVERYONE, icon: Calendar,
        label: terms => terms.appointments, title: terms => terms.appointments,
        subtitle: fixed('Manage client bookings & schedule'),
        children: [
          { href: '/dashboard/appointments/schedule', roles: EVERYONE, icon: CalendarDays, label: fixed('Schedule'), title: fixed('Schedule'), subtitle: fixed('Manage your appointment calendar') },
        ],
      },
      { href: '/dashboard/customers', roles: EVERYONE, icon: Users, label: terms => terms.customers, title: terms => terms.customers, subtitle: terms => `${terms.customers} profiles & activity` },
    ],
  },
  {
    label: 'TOOLS',
    items: [
      { href: '/dashboard/import', icon: Download, label: fixed('Import Website'), title: fixed('Import from Website'), subtitle: fixed('Set up your business from your existing website') },
      { href: '/dashboard/agents', icon: Bot, label: fixed('AI Agents'), title: fixed('AI Agents'), subtitle: fixed('Configure voice agent personalities') },
      { href: '/dashboard/services', icon: ClipboardList, label: fixed('Services'), title: fixed('Services'), subtitle: fixed('Your service catalog') },
      { href: '/dashboard/skills', icon: Wand2, label: fixed('AI Skills'), title: fixed('AI Skills'), subtitle: fixed('Choose what your AI can discuss with callers') },
      { href: '/dashboard/faqs', icon: Lightbulb, label: fixed('Knowledge'), title: fixed('Knowledge Base'), subtitle: fixed('Train your AI with Q&A pairs') },
      { href: '/dashboard/widget', icon: Code2, label: fixed('Widget'), title: fixed('Widget'), subtitle: fixed('Embed the AI on your website') },
      { href: '/dashboard/website', icon: Globe, label: fixed('Website'), title: fixed('Website Builder'), subtitle: fixed('Build your business website') },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { href: '/dashboard/subscription', roles: OWNER, icon: Sparkles, label: fixed('Plan'), title: fixed('Plan & Billing'), subtitle: fixed('Manage your subscription') },
      { href: '/dashboard/team', roles: OWNER, icon: UserCog, label: fixed('Team'), title: fixed('Team'), subtitle: fixed('Staff accounts, roles and invitations') },
      { href: '/dashboard/notifications', roles: EVERYONE, icon: Bell, label: fixed('Notifications'), title: fixed('Notifications'), subtitle: fixed('Alerts, calls, and system updates'), badge: 'notifications' },
      { href: '/dashboard/support', icon: Headset, label: fixed('Support'), title: fixed('Support'), subtitle: fixed('Help & contact options') },
      { href: '/dashboard/settings', icon: Settings, label: fixed('Settings'), title: fixed('Settings'), subtitle: fixed('Business profile & configuration') },
    ],
  },
];

// Pages that are not sidebar items but still need a top-bar title.
const EXTRA_PAGES: { match: RegExp; item: Omit<NavItem, 'href' | 'label'> }[] = [
  { match: /^\/dashboard\/setup$/, item: { icon: Sparkles, title: fixed('Shop Setup'), subtitle: fixed('Get your AI salesperson ready to sell') } },
  { match: /^\/dashboard\/catalog\/.+/, item: { roles: EVERYONE, icon: Package, title: fixed('Item Detail'), subtitle: fixed('View and manage catalog item') } },
  { match: /^\/dashboard\/agents\/.+/, item: { icon: Bot, title: fixed('Agent Studio'), subtitle: fixed('Configure and test live voice') } },
];

const ALL_ITEMS = NAV_GROUPS.flatMap(group => group.items.flatMap(item => [item, ...(item.children ?? [])]));

/** The nav entry for a pathname: exact match first, then extra pages, then the closest parent. */
export function pageFor(pathname: string) {
  const exact = ALL_ITEMS.find(item => item.href === pathname);
  if (exact) return exact;
  const extra = EXTRA_PAGES.find(entry => entry.match.test(pathname));
  if (extra) return { ...extra.item, href: pathname, label: extra.item.title };
  const parent = [...ALL_ITEMS].sort((a, b) => b.href.length - a.href.length)
    .find(item => item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
  return parent ?? ALL_ITEMS[0];
}

export function isActive(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** Whether a role may open a dashboard page (pages outside the nav: owner and managers). */
export function canOpen(pathname: string, role: Role) {
  if (role === 'owner') return true;
  const page = pageFor(pathname);
  const known = page.href === pathname || isActive(pathname, page.href);
  return known && (page.roles ?? ['owner', 'manager']).includes(role);
}

/** The nav without the items a role cannot use. */
export function navFor(role: Role) {
  const allowed = (item: NavItem) => (item.roles ?? ['owner', 'manager']).includes(role);
  return NAV_GROUPS
    .map(group => ({ ...group, items: group.items.filter(allowed).map(item => ({ ...item, children: item.children?.filter(allowed) })) }))
    .filter(group => group.items.length);
}
