'use client';

import { createContext, useContext } from 'react';
import { termsFor, type IndustryTerms, type PlanId } from '@/constants';

export type DashboardBusiness = { id: string; name: string; slug: string; plan: PlanId; industry_id: string; currency: string };
export type DashboardUser = { email: string; full_name: string };

export type DashboardContextValue = {
  user: DashboardUser;
  business: DashboardBusiness | null;
  terms: IndustryTerms;
  unreadNotifications: number;
};

const Context = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ value, children }: {
  value: Omit<DashboardContextValue, 'terms'>; children: React.ReactNode;
}) {
  const terms = termsFor(value.business?.industry_id ?? 'other');
  return <Context.Provider value={{ ...value, terms }}>{children}</Context.Provider>;
}

export function useDashboard() {
  const context = useContext(Context);
  if (!context) throw new Error('DashboardProvider is required.');
  return context;
}
