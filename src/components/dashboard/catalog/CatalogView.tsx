'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, FileSpreadsheet, LayoutGrid, Package, Pencil, Plus, Search, Send, Store, Tag, Trash2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatServicePrice } from '@/lib/utils';
import { ChannelImport } from './ChannelImport';
import { ImportModal } from './ImportModal';
import { HIGHLIGHTS, ITEM_STATUSES, capitalize, typeLabel, type CatalogItem } from './types';

/** Catalog list (APP_SPEC C3): stats, filters, rows with storefront toggle, Excel import. */
export function CatalogView() {
  const toast = useToast();
  const router = useRouter();
  const { business } = useDashboard();
  // Salespeople see the catalog read-only (the API refuses changes too).
  const canEdit = business?.role !== 'sales';
  const industry = business?.industry_id ?? 'other';
  const currency = business?.currency ?? 'USD';
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [importing, setImporting] = useState(false);
  const [fromChannel, setFromChannel] = useState(false);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);

  const load = useCallback(async () => {
    try { setItems((await api<{ items: CatalogItem[] }>('/api/catalog')).items); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function toggleStorefront(item: CatalogItem, value: boolean) {
    setItems(list => list?.map(entry => (entry.id === item.id ? { ...entry, storefront_enabled: value } : entry)) ?? null);
    try { await api(`/api/catalog/${item.id}`, { method: 'PATCH', body: { storefront_enabled: value } }); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  async function remove(item: CatalogItem) {
    setDeleting(null);
    setItems(list => list?.filter(entry => entry.id !== item.id) ?? null);
    try { await api(`/api/catalog/${item.id}`, { method: 'DELETE' }); toast.success('Item deleted'); router.refresh(); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  if (!items) return <PageSkeleton />;

  const q = search.trim().toLowerCase();
  const c = category.trim().toLowerCase();
  const visible = items.filter(item => (!type || item.item_type === type) && (!status || item.status === status)
    && (!c || item.category.toLowerCase().includes(c))
    && (!q || `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(q)));
  const onStorefront = items.filter(item => item.storefront_enabled).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={Package} tint="red" value={visible.length} label="Total Items" />
        <KpiCard icon={CheckCircle2} tint="red" value={visible.filter(item => item.status === 'active').length} label="Active" />
        <KpiCard icon={XCircle} tint="orange" value={visible.filter(item => item.status === 'inactive').length} label="Inactive" />
        <KpiCard icon={Store} tint="purple" value={visible.filter(item => item.storefront_enabled).length} label="Storefront Enabled" />
      </div>

      <Card className="pb-3">
        <CardHeader icon={Package} title="Catalog" subtitle={`${items.length} items · ${onStorefront} on storefront`}
          action={canEdit && (
            <div className="flex flex-wrap justify-end gap-2">
              {business?.role !== 'sales' && (
                <Link href="/dashboard/settings?tab=fields" className="inline-flex h-8 items-center gap-1.5 rounded-field px-3 text-xs font-semibold text-gray-300 transition hover:bg-white/5 hover:text-white max-sm:h-10">
                  <Tag className="h-4 w-4" /> Customize fields
                </Link>
              )}
              <Button size="sm" variant="ghost" onClick={() => setFromChannel(true)}><Send className="h-4 w-4" /> From Telegram channel</Button>
              <Button size="sm" variant="ghost" onClick={() => setImporting(true)}><FileSpreadsheet className="h-4 w-4" /> Import Excel</Button>
              <Button size="sm" onClick={() => router.push('/dashboard/catalog/new')}><Plus className="h-4 w-4" /> Add Item</Button>
            </div>
          )} />
        <div className="grid gap-3 px-5 pt-4 md:grid-cols-[2fr_1.3fr_1fr_1fr]">
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title, category or description..." className="pl-9" />
          </label>
          <label className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input value={category} onChange={event => setCategory(event.target.value)} placeholder="Filter by category..." className="pl-9" />
          </label>
          <Select value={type} onChange={event => setType(event.target.value)} aria-label="Type filter">
            <option value="">All Types</option>
            {['service', 'product', 'listing'].map(value => <option key={value} value={value}>{capitalize(value)}</option>)}
          </Select>
          <Select value={status} onChange={event => setStatus(event.target.value)} aria-label="Status filter">
            <option value="">All Statuses</option>
            {ITEM_STATUSES.map(value => <option key={value} value={value}>{capitalize(value)}</option>)}
          </Select>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={Package} title={items.length ? 'No items match your filters' : 'No catalog items yet'}
            description={items.length ? 'Try adjusting your search or filters.' : 'Add the services, products or listings your AI should know about, or import them from Excel.'} />
        ) : (
          <ul className="mt-4 divide-y divide-ink-700">
            {visible.map(item => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5 transition hover:bg-ink-750/40">
                <Link href={`/dashboard/catalog/${item.id}`} className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-ink-700 bg-ink-850">
                  {item.images[0]
                    // eslint-disable-next-line @next/next/no-img-element -- local uploads
                    ? <img src={item.images[0]} alt="" className="h-full w-full object-cover" />
                    : <LayoutGrid className="h-6 w-6 text-gray-600" />}
                </Link>
                <div className="min-w-[200px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/dashboard/catalog/${item.id}`} className="truncate text-sm font-semibold text-white hover:underline">{item.title}</Link>
                    <StatusPill tone={item.item_type === 'product' ? 'orange' : item.item_type === 'listing' ? 'blue' : 'red'}>{typeLabel(industry, item.item_type)}</StatusPill>
                    {item.highlight && <StatusPill tone={HIGHLIGHTS[item.highlight].tone}>{HIGHLIGHTS[item.highlight].label}</StatusPill>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                    {item.category && <span className="inline-flex items-center gap-1"><Tag className="h-3 w-3" />{item.category}</span>}
                    <span>Added {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-crimson-bright">
                    {item.variant_count && item.from_price !== null && item.from_price !== undefined
                      ? `From ${formatServicePrice('fixed', item.from_price, null, currency)}`
                      : formatServicePrice(item.price_type, item.price, item.price_max, currency)}
                  </div>
                  {Boolean(item.variant_count) && (
                    <div className={cn('text-[11px]', item.total_stock ? 'text-gray-400' : 'text-orange-400')}>
                      {item.variant_count} size{item.variant_count === 1 ? '' : 's'} · {item.total_stock ? `${item.total_stock} in stock` : 'Out of stock'}
                    </div>
                  )}
                  <StatusPill status={item.status} className="mt-1" />
                </div>
                {canEdit && <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">Storefront</span>
                  <Toggle checked={item.storefront_enabled} onChange={value => void toggleStorefront(item, value)} label={`Show ${item.title} on storefront`} />
                </div>}
                <div className="flex items-center gap-1">
                  <a href={`/catalog/${item.id}`} target="_blank" rel="noreferrer" aria-label="Open public page" title="Open public page"
                    className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><ExternalLink className="h-4 w-4" /></a>
                  {canEdit && <Link href={`/dashboard/catalog/${item.id}`} aria-label={`Edit ${item.title}`} className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></Link>}
                  {canEdit && <button onClick={() => setDeleting(item)} aria-label={`Delete ${item.title}`} className={cn('rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright')}><Trash2 className="h-4 w-4" /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {importing && <ImportModal onClose={() => setImporting(false)} onImported={() => void load()} />}
      <Modal open={fromChannel} onClose={() => setFromChannel(false)} size="xl" title="Import from your Telegram channel"
        subtitle="Turn your channel's posts into products with sizes, prices and photos">
        <ChannelImport onApplied={() => { void load(); router.refresh(); }} />
      </Modal>
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm" title="Delete item?"
        subtitle={deleting ? `"${deleting.title}" will be removed from your catalog, storefront and AI agent.` : ''}
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="danger" onClick={() => deleting && void remove(deleting)}>Delete</Button></>}>
        <p className="text-sm text-gray-400">Its inquiries and deposit bookings are deleted too; past orders are kept. This can&apos;t be undone.</p>
      </Modal>
    </div>
  );
}
