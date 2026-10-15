'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Bot, CalendarDays, Check, CreditCard, LayoutGrid, Mail, MapPin, MessageSquare, Phone, ShoppingBag, Star, Tag, X } from 'lucide-react';
import { ItemVoiceWidget } from '@/components/voice/ItemVoiceWidget';
import { cn, formatPrice, formatServicePrice } from '@/lib/utils';
import { termsFor, APP_NAME } from '@/constants';
import type { PublicItem } from '@/lib/public-catalog';
import { AskModal, PaymentModal, ScheduleModal } from './ItemModals';

type Action = 'ask' | 'schedule' | 'deposit' | 'purchase';

const TYPE_LABEL = { service: 'Service', product: 'Product', listing: 'Listing' } as const;

/** Public item page (APP_SPEC A5): gallery, details, actions, "Offered by", item AI widget. */
export function ItemPageView({ item }: { item: PublicItem }) {
  const params = useSearchParams();
  const [photo, setPhoto] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const term = termsFor(item.industry_id).appointment;
  const price = formatServicePrice(item.price_type, item.price, item.price_max, item.currency);
  const canBuy = item.status === 'active' && item.item_type === 'product' && item.price_type === 'fixed' && item.price > 0;
  const canDeposit = item.status === 'active' && Boolean(item.deposit_amount);
  const modalItem = { id: item.id, title: item.title, business_id: item.business_id, currency: item.currency, deposit_amount: item.deposit_amount, price: item.price };

  // Storefront "Inquire" / "Book" buttons link here with ?action=ask|schedule.
  useEffect(() => {
    const requested = params.get('action');
    if (requested === 'ask' || requested === 'schedule') setAction(requested);
  }, [params]);

  return (
    <div className="min-h-screen bg-ink-900 pb-24">
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link href="/catalog" className="inline-flex items-center gap-1.5 text-sm font-medium text-crimson-bright hover:underline"><ArrowLeft className="h-4 w-4" /> Back to Catalog</Link>
          <span className="flex items-center gap-2 text-sm font-semibold text-white"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-crimson"><Tag className="h-3.5 w-3.5" /></span>{APP_NAME}</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <div>
            <button onClick={() => item.images.length && setFullscreen(true)} className="relative block aspect-[16/10] w-full overflow-hidden rounded-2xl bg-ink-800">
              {item.images[photo]
                // eslint-disable-next-line @next/next/no-img-element -- local uploads
                ? <img src={item.images[photo]} alt={item.title} className="h-full w-full object-cover" />
                : <span className="flex h-full items-center justify-center text-gray-600"><LayoutGrid className="h-12 w-12" /></span>}
              <span className="absolute left-3 top-3 flex gap-2">
                {item.is_featured && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-black"><Star className="h-3 w-3" /> Featured</span>}
                <span className="rounded-full bg-orange-500/90 px-2.5 py-0.5 text-xs font-semibold capitalize text-white">{item.status}</span>
              </span>
              {item.images.length > 0 && <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">{photo + 1}/{item.images.length} · Click to expand</span>}
            </button>
            {item.images.length > 1 && (
              <div className="mt-3 flex gap-3">
                {item.images.map((url, index) => (
                  <button key={url} onClick={() => setPhoto(index)} aria-label={`Photo ${index + 1}`}
                    className={cn('h-20 w-24 overflow-hidden rounded-xl border-2', index === photo ? 'border-crimson' : 'border-transparent opacity-70 hover:opacity-100')}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <section className="rounded-2xl border border-ink-700 bg-ink-800 p-6">
            <div className="text-3xl font-bold text-crimson-bright">{price}</div>
            <h1 className="mt-2 text-2xl font-bold text-white">{item.title}</h1>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.category && <span className="rounded-full bg-crimson/15 px-3 py-1 text-xs text-crimson-bright">{item.category}</span>}
              <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs text-blue-400">{TYPE_LABEL[item.item_type]}</span>
            </div>
            {item.features.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {item.features.map(feature => <span key={feature} className="inline-flex items-center gap-1 rounded-full bg-crimson/10 px-3 py-1 text-xs text-gray-200"><Check className="h-3 w-3 text-crimson-bright" />{feature}</span>)}
              </div>
            )}
            <h2 className="label-caps mb-2 mt-6">About this item</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-300">{item.description || 'Contact the business for more details.'}</p>
            {item.details.some(row => row.value) && (
              <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {item.details.filter(row => row.value).map(row => (
                  <div key={row.key}><dt className="text-[11px] uppercase tracking-wide text-gray-500">{row.key}</dt><dd className="text-sm text-gray-100">{row.value}</dd></div>
                ))}
              </dl>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:h-fit">
          <section className="rounded-2xl border border-ink-700 bg-ink-800 p-5">
            <div className="text-2xl font-bold text-white">{price}</div>
            <div className="mt-4 space-y-2.5">
              {canBuy && (
                <button onClick={() => setAction('purchase')} className="flex w-full items-center justify-center gap-2 rounded-field bg-primary-gradient py-3 text-sm font-semibold text-white">
                  <ShoppingBag className="h-4 w-4" /> Buy Now · {formatPrice(item.price, item.currency)}
                </button>
              )}
              {canDeposit && (
                <button onClick={() => setAction('deposit')} className="flex w-full items-center justify-center gap-2 rounded-field border border-crimson/40 bg-crimson/15 py-3 text-sm font-semibold text-crimson-bright hover:bg-crimson/25">
                  <CreditCard className="h-4 w-4" /> Book &amp; Pay Deposit · {formatPrice(item.deposit_amount ?? 0, item.currency)}
                </button>
              )}
              <button onClick={() => setAction('schedule')} className="flex w-full items-center justify-center gap-2 rounded-field border border-crimson/40 bg-crimson/15 py-3 text-sm font-semibold text-crimson-bright hover:bg-crimson/25">
                <CalendarDays className="h-4 w-4" /> Schedule
              </button>
              <button onClick={() => setAction('ask')} className="flex w-full items-center justify-center gap-2 rounded-field bg-ink-700 py-3 text-sm font-semibold text-gray-200 hover:bg-ink-600">
                <MessageSquare className="h-4 w-4" /> Ask a Question
              </button>
            </div>
            <ul className="mt-5 space-y-3 text-xs text-gray-400">
              <li className="flex gap-2"><Bot className="mt-0.5 h-4 w-4 shrink-0 text-crimson-bright" /><span><b className="text-gray-200">AI Agent available</b> — use the phone button at the bottom-right</span></li>
              {canDeposit && <li className="flex gap-2"><CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-crimson-bright" /><span><b className="text-gray-200">Secure Deposit via Chapa</b> — Pay {formatPrice(item.deposit_amount ?? 0, item.currency)} to reserve your spot. Confirmed within 1–2 business days.</span></li>}
              <li className="flex gap-2"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-crimson-bright" /><span><b className="text-gray-200">Book an Appointment</b> — Select a date that works for you. Confirmation sent by email.</span></li>
            </ul>
            {(canBuy || canDeposit) && !item.payments_enabled && <p className="mt-4 rounded-lg bg-orange-500/10 p-2.5 text-xs text-orange-300">Online payments are not set up for this business yet.</p>}
          </section>

          <section className="rounded-2xl border border-ink-700 bg-ink-800 p-5">
            <h2 className="label-caps mb-3">Offered by</h2>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-crimson text-lg font-bold text-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- business logo */}
                {item.logo_url ? <img src={item.logo_url} alt="" className="h-full w-full object-cover" /> : item.business_name[0]}
              </span>
              <div>
                <Link href={`/store/${item.business_slug}`} className="font-semibold text-white hover:underline">{item.business_name}</Link>
                {(item.business_city || item.business_state) && <div className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{[item.business_city, item.business_state].filter(Boolean).join(', ')}</div>}
              </div>
            </div>
            <div className="mt-3 space-y-1 text-sm">
              {item.business_phone && <a href={`tel:${item.business_phone}`} className="flex items-center gap-2 text-crimson-bright hover:underline"><Phone className="h-3.5 w-3.5" />{item.business_phone}</a>}
              {item.business_email && <a href={`mailto:${item.business_email}`} className="flex items-center gap-2 text-crimson-bright hover:underline"><Mail className="h-3.5 w-3.5" />{item.business_email}</a>}
            </div>
          </section>
        </aside>
      </main>

      {fullscreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6" onClick={() => setFullscreen(false)}>
          <button aria-label="Close" className="absolute right-5 top-5 text-white"><X className="h-7 w-7" /></button>
          {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
          <img src={item.images[photo]} alt={item.title} className="max-h-full max-w-full rounded-xl object-contain" />
        </div>
      )}
      {action === 'ask' && <AskModal item={modalItem} onClose={() => setAction(null)} />}
      {action === 'schedule' && <ScheduleModal item={modalItem} onClose={() => setAction(null)} />}
      {(action === 'deposit' || action === 'purchase') && <PaymentModal item={modalItem} kind={action} onClose={() => setAction(null)} />}

      <ItemVoiceWidget businessId={item.business_id} businessName={item.business_name} agentId={item.agent_id}
        itemId={item.id} itemTitle={item.title} term={term} />
    </div>
  );
}
