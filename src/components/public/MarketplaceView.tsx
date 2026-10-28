'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Boxes, Globe, Home, LayoutGrid, Search, Star, Tag, Wrench, X, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatServicePrice } from '@/lib/utils';
import { INDUSTRIES, APP_NAME } from '@/constants';
import { IndustryIcon } from '@/components/ui/IndustryIcon';

type Item = {
  id: string; item_type: 'service' | 'product' | 'listing'; title: string; description: string; category: string; price: number;
  price_max: number | null; price_type: string; is_featured: boolean; image: string | null; currency: string;
  business_name: string; logo_url: string; city: string;
};
type Filters = { search: string; industry: string; category: string; type: string; min: string; max: string };

const EMPTY: Filters = { search: '', industry: '', category: '', type: '', min: '', max: '' };
const TYPES = [{ id: '', label: 'All Types' }, { id: 'service', label: 'Services' }, { id: 'product', label: 'Products' }, { id: 'listing', label: 'Listings' }];

/** Marketplace (APP_SPEC A4): storefront items from every business, with filters. */
export function MarketplaceView() {
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [data, setData] = useState<{ items: Item[]; categories: string[] } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (filters: Filters) => {
    setData(null); setError('');
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    try { setData(await api(`/api/public/catalog?${params}`)); }
    catch (issue) { setError(errorMessage(issue)); }
  }, []);
  useEffect(() => { void load(applied); }, [applied, load]);

  const apply = (event?: FormEvent) => { event?.preventDefault(); setApplied(draft); };
  const clear = (key: keyof Filters) => { const next = { ...applied, [key]: '' }; setDraft(next); setApplied(next); };
  const industry = INDUSTRIES.find(entry => entry.id === applied.industry);
  const chips: [keyof Filters, string][] = [
    ...(applied.search ? [['search', `"${applied.search}"`] as [keyof Filters, string]] : []),
    ...(industry ? [['industry', industry.label] as [keyof Filters, string]] : []),
    ...(applied.category ? [['category', applied.category] as [keyof Filters, string]] : []),
    ...(applied.type ? [['type', TYPES.find(type => type.id === applied.type)?.label.replace(/s$/, '') ?? applied.type] as [keyof Filters, string]] : []),
    ...(applied.min ? [['min', `Min ${applied.min}`] as [keyof Filters, string]] : []),
    ...(applied.max ? [['max', `Max ${applied.max}`] as [keyof Filters, string]] : []),
  ];

  return (
    <div className="min-h-screen bg-ink-900">
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-white"><Home className="h-4 w-4 text-brand-bright" /> {APP_NAME}</Link>
          <Link href="/dashboard" className="rounded-field bg-primary-gradient px-4 py-1.5 text-sm font-semibold text-white">Agent Login</Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="text-3xl font-bold text-white">Explore Services &amp; Products</h1>
        <p className="mt-1 text-sm text-muted">{data ? (data.items.length ? `${data.items.length} items available` : 'No items match your filters') : 'Loading items…'}</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <form onSubmit={apply} className="h-fit space-y-5 rounded-2xl border border-ink-700 bg-ink-800 p-5 lg:sticky lg:top-20">
            <div className="label-caps">Filters</div>
            <label className="block"><span className="label-caps">Search</span>
              <div className="relative mt-1.5"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                <input className="field pl-9" placeholder="Title, category..." value={draft.search} onChange={event => setDraft({ ...draft, search: event.target.value })} /></div>
            </label>
            <div>
              <span className="label-caps">Industry</span>
              <div className="mt-1.5 max-h-56 space-y-0.5 overflow-y-auto">
                {[{ id: '', label: 'All Industries' }, ...INDUSTRIES.map(({ id, label }) => ({ id: id as string, label }))].map(option => (
                  <button key={option.id} type="button" onClick={() => setDraft({ ...draft, industry: option.id })}
                    className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm', draft.industry === option.id ? 'bg-brand/15 text-white' : 'text-gray-400 hover:bg-ink-750')}>
                    {option.id ? <IndustryIcon id={option.id} className="h-3.5 w-3.5 shrink-0" /> : <Globe className="h-3.5 w-3.5 shrink-0" />}{option.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block"><span className="label-caps">Category</span>
              <select className="field mt-1.5" value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
                <option value="">All Categories</option>
                {(data?.categories ?? []).map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <div>
              <span className="label-caps">Item Type</span>
              <div className="mt-1.5 space-y-0.5">
                {TYPES.map(option => (
                  <button key={option.id} type="button" onClick={() => setDraft({ ...draft, type: option.id })}
                    className={cn('w-full rounded-lg px-2.5 py-1.5 text-left text-sm', draft.type === option.id ? 'bg-brand/15 text-white' : 'text-gray-400 hover:bg-ink-750')}>{option.label}</button>
                ))}
              </div>
            </div>
            <div><span className="label-caps">Price Range</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <input className="field" type="number" min="0" placeholder="Min" value={draft.min} onChange={event => setDraft({ ...draft, min: event.target.value })} aria-label="Minimum price" />
                <input className="field" type="number" min="0" placeholder="Max" value={draft.max} onChange={event => setDraft({ ...draft, max: event.target.value })} aria-label="Maximum price" />
              </div>
            </div>
            <button type="submit" className="w-full rounded-field bg-primary-gradient py-2.5 text-sm font-semibold text-white">Apply Filters</button>
          </form>

          <section>
            {chips.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {chips.map(([key, label]) => (
                  <button key={key} onClick={() => clear(key)} className="inline-flex items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-3 py-1 text-xs text-gray-200">
                    {label} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
            {error ? <p className="text-sm text-red-400">{error}</p> : !data ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-80 animate-pulse rounded-2xl bg-ink-800" />)}</div>
            ) : data.items.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-ink-700 bg-ink-800 px-6 py-16 text-center">
                <XCircle className="h-12 w-12 text-brand-bright" />
                <h2 className="mt-3 text-lg font-semibold text-white">No items found</h2>
                <p className="mt-1 max-w-sm text-sm text-muted">There are no services, products, or listings that match your current filters.</p>
                <button onClick={() => { setDraft(EMPTY); setApplied(EMPTY); }} className="mt-5 rounded-field bg-primary-gradient px-5 py-2 text-sm font-semibold text-white">Clear All Filters</button>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data.items.map(item => (
                  <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-800 transition hover:border-brand/40">
                    <div className="relative aspect-[16/10] bg-ink-850">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
                      {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-gray-600"><LayoutGrid className="h-10 w-10" /></span>}
                      <span className={cn('absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
                        item.item_type === 'product' ? 'bg-purple-500/90 text-white' : item.item_type === 'listing' ? 'bg-teal-500/90 text-white' : 'bg-blue-500/90 text-white')}>
                        {item.item_type === 'product' ? <Boxes className="h-3 w-3" /> : <Wrench className="h-3 w-3" />}
                        {item.item_type === 'product' ? 'Product' : item.item_type === 'listing' ? 'Listing' : 'Service'}
                      </span>
                      {item.is_featured && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-black"><Star className="h-3 w-3" />Featured</span>}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      {item.category && <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500"><Tag className="h-3 w-3" />{item.category}</div>}
                      <h2 className="mt-1 line-clamp-1 font-bold text-white">{item.title}</h2>
                      <p className="mt-1 line-clamp-2 text-sm text-gray-400">{item.description}</p>
                      <div className="mt-3 text-lg font-bold text-brand-bright">{formatServicePrice(item.price_type, item.price, item.price_max, item.currency)}</div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                        <span className="flex h-5 w-5 items-center justify-center rounded bg-brand text-[10px] font-bold text-white">{item.business_name[0]}</span>
                        {item.business_name}{item.city && ` · ${item.city}`}
                      </div>
                      <Link href={`/catalog/${item.id}`} className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-field bg-primary-gradient py-2 text-sm font-semibold text-white">
                        View Details <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
