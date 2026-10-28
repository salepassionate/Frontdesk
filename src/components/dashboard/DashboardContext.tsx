'use client';

import { createContext, useContext } from 'react';
import { resolveTerms, type IndustryTerms, type PlanId, type Role } from '@/constants';
import type { Brand } from '@/lib/brand';
import type { MenuEntry } from './nav';

export type DashboardBusiness = {
  id: string; name: string; slug: string; plan: PlanId; industry_id: string; currency: string;
  /** The signed-in person's role in this business. */
  role: Role;
  custom_terms?: Partial<IndustryTerms>;
};
export type DashboardUser = { email: string; full_name: string };

export type DashboardContextValue = {
  user: DashboardUser;
  business: DashboardBusiness | null;
  terms: IndustryTerms;
  unreadNotifications: number;
  /** Telegram chats with customer messages nobody has opened yet. */
  unreadInbox: number;
  /** The business's menu choices (db/menu.sql), applied by the sidebar. */
  menu: MenuEntry[];
  /** The shop's branding (db/branding.sql): logo, display name, accent, theme. */
  brand: Brand;
};

const Context = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ value, children }: {
  value: Omit<DashboardContextValue, 'terms'>; children: React.ReactNode;
}) {
  const terms = resolveTerms(value.business?.industry_id ?? 'other', value.business?.custom_terms);
  return <Context.Provider value={{ ...value, terms }}>{children}</Context.Provider>;
}

export function useDashboard() {
  const context = useContext(Context);
  if (!context) throw new Error('DashboardProvider is required.');
  return context;
}

export function useOptionalDashboard(): DashboardContextValue | null {
  return useContext(Context);
}
