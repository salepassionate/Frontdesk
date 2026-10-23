'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, ChevronDown, DollarSign, Search, UserCheck, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusPill } from '@/components/ui/StatusPill';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { formatInZone } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';

type HistoryItem = {
  id: string; scheduled_at: string; service_name: string; duration_minutes: number; status: string;
  payment_status: string; amount_paid: number;
};
type Customer = {
  key: string; name: string; email: string; phone: string; interest: string; budgets: string[]; portalSince: string | null;
  appointments: number; completed: number; pending: number; paid: number; lastVisit: string | null; history: HistoryItem[];
  stage: string; orders: number;
};
type Data = {
  customers: Customer[]; currency: string; timezone: string;
  stats: { totalClients: number; portalAccounts: number; totalAppointments: number; totalOrders: number; totalRevenue: number };
};

/** {Customers} (APP_SPEC C12): profiles built from bookings, expandable history. */
export function CustomersView() {
  const toast = useToast();
  const { terms } = useDashboard();
  const [data, setData] = useState<Data | null>(null);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/customers')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!data) return <PageSkeleton />;
  const { customers, stats, currency, timezone } = data;
  const q = search.trim().toLowerCase();
  const visible = customers.filter(customer => !q
    || `${customer.name} ${customer.email} ${customer.phone} ${customer.budgets.join(' ')}`.toLowerCase().includes(q));
  const day = (value: string) => formatInZone(value, timezone, { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={Users} tint="red" value={stats.totalClients} label={`Total ${terms.customers}`} />
        <KpiCard icon={UserCheck} tint="indigo" value={stats.portalAccounts} label="Portal Accounts" />
        <KpiCard icon={CalendarDays} tint="orange" value={stats.totalAppointments + stats.totalOrders}
          label={stats.totalOrders ? `${terms.appointments} & orders` : `Total ${terms.appointments}`} />
        <KpiCard icon={DollarSign} tint="red" value={formatPrice(stats.totalRevenue, currency)} label="Total Revenue" />
      </div>

      <Card className="pb-3">
        <CardHeader icon={Users} title={`${terms.customer} Profiles`}
          subtitle={`${customers.length} unique ${terms.customers.toLowerCase()} · click to expand their history`} />
        <div className="px-5 pt-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, email, phone or budget..." className="pl-9" />
          </label>
        </div>
        {visible.length === 0 ? (
          <EmptyState icon={Users} title={customers.length ? `No ${terms.customers.toLowerCase()} match your search` : `No ${terms.customers.toLowerCase()} yet`}
            description={customers.length ? 'Try a different search.' : `${terms.customers} appear here after their first ${terms.appointment.toLowerCase()} or order.`} />
        ) : (
          <ul className="mt-4 space-y-2 px-5">
            {visible.map(customer => {
              const isOpen = expanded === customer.key;
              return (
                <li key={customer.key} className="overflow-hidden rounded-xl border border-ink-700 bg-ink-850">
                  <button onClick={() => setExpanded(isOpen ? null : customer.key)} aria-expanded={isOpen}
                    className="flex w-full flex-wrap items-center gap-4 p-4 text-left transition hover:bg-ink-750/50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-crimson to-crimson-deeper text-sm font-bold text-white">
                      {(customer.name[0] ?? '?').toUpperCase()}
                    </span>
                    <div className="min-w-[180px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{customer.name}</span>
                        {customer.portalSince && <StatusPill tone="indigo">Portal Account</StatusPill>}
                        {customer.stage && <StatusPill tone="indigo">{customer.stage}</StatusPill>}
                        {customer.pending > 0 && <StatusPill tone="amber">{customer.pending} pending</StatusPill>}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">{[customer.email, customer.phone].filter(Boolean).join(' · ')}</div>
                    </div>
                    <div className="grid grid-cols-4 gap-5 text-center">
                      {[[customer.orders ? 'Orders' : terms.appointments, customer.orders || customer.appointments], ['Completed', customer.completed],
                        ['Paid', formatPrice(customer.paid, currency)], [customer.orders ? 'Last order' : 'Last Visit', customer.lastVisit ? day(customer.lastVisit) : '—']].map(([label, value]) => (
                        <div key={String(label)}>
                          <div className="text-sm font-semibold text-white">{value}</div>
                          <div className="text-[10px] uppercase tracking-wide text-gray-500">{label}</div>
                        </div>
                      ))}
                    </div>
                    <ChevronDown className={cn('h-4 w-4 text-gray-500 transition', isOpen && 'rotate-180')} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-ink-700 p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg bg-ink-800 p-3">
                          <div className="label-caps">Interested In</div>
                          <div className="mt-1 text-sm text-gray-200">{customer.interest || '—'}</div>
                        </div>
                        <div className="rounded-lg bg-ink-800 p-3">
                          <div className="label-caps">{customer.portalSince ? 'Portal Since' : 'Budget Range'}</div>
                          <div className="mt-1 text-sm text-gray-200">
                            {customer.portalSince ? day(customer.portalSince) : customer.budgets.join(', ') || '—'}
                          </div>
                        </div>
                      </div>
                      <h4 className="label-caps mb-2 mt-4">{customer.orders ? 'Order' : terms.appointment} History ({customer.history.length})</h4>
                      <Table>
                        <thead><tr><Th>Date &amp; Time</Th><Th>Service</Th><Th>Duration</Th><Th>Status</Th><Th>Payment</Th><Th /></tr></thead>
                        <tbody>
                          {customer.history.map(item => (
                            <Tr key={item.id}>
                              <Td className="whitespace-nowrap">{formatInZone(item.scheduled_at, timezone, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</Td>
                              <Td>{item.service_name || 'General'}</Td>
                              <Td>{item.duration_minutes ? `${item.duration_minutes} min` : '—'}</Td>
                              <Td><StatusPill status={item.status} dot /></Td>
                              <Td>
                                {item.payment_status === 'unpaid' ? <span className="text-xs text-orange-400">Unpaid</span> : (
                                  <span className="text-xs text-green-400">
                                    <Check className="mr-1 inline h-3 w-3" />{item.payment_status === 'cash' ? 'Cash' : 'Paid'}
                                    {item.amount_paid > 0 && <span className="ml-1 text-gray-300">{formatPrice(item.amount_paid, currency)}</span>}
                                  </span>
                                )}
                              </Td>
                              <Td><Link href={customer.orders ? '/dashboard/orders' : '/dashboard/appointments'} className="text-xs text-crimson-bright hover:underline">View</Link></Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
