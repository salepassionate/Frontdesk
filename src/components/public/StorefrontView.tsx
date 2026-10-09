'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Globe, LayoutGrid, MessageSquare, Search, Star, Tag } from 'lucide-react';
import { formatServicePrice } from '@/lib/utils';

export type StoreItem = {
  id: string; item_type: string; title: string; description: string; category: string; price: number; price_max: number | null;
  price_type: string; is_featured: boolean; image: string | null; features: string[];
};

const TYPE_LABEL: Record<string, string> = { service: 'Service', product: 'Product', listing: 'Listing' };

function ItemCard({ item, currency, wide = false }: { item: StoreItem; currency: string; wide?: boolean }) {
  return (
    <article className={`flex flex-col overflow-hidden rounded-[14px] border border-[#f3d9d6] bg-white shadow-[0_6px_24px_rgba(127,29,29,0.08)] ${wide ? 'max-w-[540px]' : ''}`}>
      <Link href={`/catalog/${item.id}`} className="relative block aspect-[16/9] bg-[#fbeeec]">
        {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
        {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[#e7b8b3]"><LayoutGrid className="h-10 w-10" /></span>}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-gray-700">{TYPE_LABEL[item.item_type] ?? item.item_type}</span>
        {item.is_featured && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-orange-500 px-2.5 py-0.5 text-xs font-semibold text-white"><Star className="h-3 w-3" /> Featured</span>}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <Link href={`/catalog/${item.id}`} className="font-bold text-gray-900 hover:underline">{item.title}</Link>
        {item.category && <div className="mt-0.5 flex items-center gap-1 text-xs text-gray-500"><Tag className="h-3 w-3" />{item.category}</div>}
        <p className="mb-3 mt-1.5 line-clamp-2 text-sm text-gray-600">{item.description}</p>
        {item.features.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">{item.features.slice(0, 4).map(feature => <span key={feature} className="rounded-full bg-[#fde8e6] px-2.5 py-0.5 text-[11px] text-red-700">{feature}</span>)}</div>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#f6e4e1] pt-3">
          <span className="font-bold text-red-800">{formatServicePrice(item.price_type, item.price, item.price_max, currency)}</span>
          <div className="flex gap-1.5">
            <Link href={`/catalog/${item.id}?action=ask`} className="inline-flex items-center gap-1 rounded-lg bg-[#fde8e6] px-3 py-1.5 text-xs font-semibold text-red-700"><MessageSquare className="h-3.5 w-3.5" /> Inquire</Link>
            <Link href={`/catalog/${item.id}?action=schedule`} className="inline-flex items-center gap-1 rounded-lg bg-[#6d28d9] px-3 py-1.5 text-xs font-semibold text-white"><CalendarDays className="h-3.5 w-3.5" /> Book</Link>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Public storefront (APP_SPEC A3): maroon header, featured section, all offerings. */
export function StorefrontView({ business, items, displayUrl }: {
  business: { name: string; currency: string; logo_url: string }; items: StoreItem[]; displayUrl: string;
}) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const visible = items.filter(item => !q || `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(q));
  const featured = visible.filter(item => item.is_featured);

  return (
    <div className="min-h-screen bg-[#fdf0ef] text-gray-900">
      <header className="bg-gradient-to-r from-[#4a0d0d] via-[#7f1d1d] to-[#3b0a0a] px-4 py-10">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-[560px]">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-crimson text-2xl font-bold text-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- business logo */}
                {business.logo_url ? <img src={business.logo_url} alt="" className="h-full w-full object-cover" /> : business.name[0]}
              </span>
              <div>
                <h1 className="text-[26px] font-bold text-white">{business.name}</h1>
                <div className="flex items-center gap-1.5 text-sm text-red-100/80"><Globe className="h-3.5 w-3.5" />{displayUrl}</div>
              </div>
            </div>
            <label className="relative mt-5 block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder={`Search ${business.name}'s offerings...`}
                className="w-full rounded-xl border-0 bg-white py-3 pl-10 pr-4 text-sm text-gray-900 outline-none ring-2 ring-transparent focus:ring-red-300" />
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        {featured.length > 0 && (
          <section>
            <h2 className="mb-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-red-800"><Star className="h-4 w-4" /> Featured</h2>
            <div className="grid gap-5 md:grid-cols-2">{featured.map(item => <ItemCard key={item.id} item={item} currency={business.currency} wide />)}</div>
          </section>
        )}
        <section>
          <h2 className="mb-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-red-800"><Tag className="h-4 w-4" /> All Offerings ({visible.length})</h2>
          {visible.length === 0 ? (
            <p className="rounded-2xl bg-white p-10 text-center text-sm text-gray-500">{items.length ? 'Nothing matches your search.' : 'No offerings yet — check back soon.'}</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map(item => <ItemCard key={item.id} item={item} currency={business.currency} />)}</div>
          )}
        </section>
      </main>
    </div>
  );
}
