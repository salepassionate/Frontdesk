'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarCheck, Copy, DollarSign, ExternalLink, LayoutGrid, Link2, MessageSquare, Package, ShoppingBag, Store } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Select, Textarea } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusPill } from '@/components/ui/StatusPill';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/dates';
import { errorMessage } from '@/lib/errors';
import { formatPrice, formatServicePrice } from '@/lib/utils';

type Tab = 'items' | 'inquiries' | 'bookings' | 'orders';
type Inquiry = {
  id: string; client_name: string; client_email: string; client_phone: string; message: string; reply: string;
  replied_at: string | null; status: 'pending' | 'replied'; created_at: string; item_id: string; item_title: string;
};
type Booking = {
  id: string; client_name: string; client_email: string; client_phone: string; deposit_amount: number;
  stripe_payment_intent_id: string; status: string; notes: string; created_at: string; item_id: string; item_title: string;
};
type Data = {
  slug: string; currency: string;
  stats: { totalItems: number; activeOnStorefront: number; pendingInquiries: number; revenue: number };
  items: { id: string; title: string; category: string; price: number; price_max: number | null; price_type: string; status: string; image: string | null }[];
  inquiries: Inquiry[]; bookings: Booking[];
  orders: { id: string; order_number: string; buyer_name: string; buyer_email: string; purchase_price: number; payment_status: string; status: string; created_at: string; item_title: string }[];
};

/**
 * Storefront Management (APP_SPEC C6). The video shows the Items tab only;
 * the Inquiries (with reply), Bookings and Orders tabs are our design.
 */
export function StorefrontView() {
  const toast = useToast();
  const params = useSearchParams();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>(() => (['inquiries', 'bookings', 'orders'].includes(params.get('tab') ?? '') ? params.get('tab') as Tab : 'items'));

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/storefront')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!data) return <PageSkeleton />;
  const storeUrl = `${window.location.origin}/store/${data.slug}`;
  const money = (amount: number) => formatPrice(amount, data.currency);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-crimson/15 text-crimson-bright"><Store className="h-5 w-5" /></span>
        <div>
          <h2 className="text-lg font-semibold text-white">Storefront Management</h2>
          <p className="text-sm text-muted">Catalog items, inquiries, bookings, and orders from your storefront</p>
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <Link2 className="h-4 w-4 text-crimson-bright" />
        <span className="label-caps">Your Marketplace URL</span>
        <code className="min-w-0 flex-1 truncate rounded-lg bg-ink-850 px-3 py-1.5 text-sm text-gray-200">{storeUrl}</code>
        <a href={storeUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-field border border-ink-600 bg-ink-750 px-3 text-xs text-gray-200 hover:bg-ink-700"><ExternalLink className="h-3.5 w-3.5" /> Open</a>
        <Button size="sm" variant="secondary" onClick={() => void navigator.clipboard.writeText(storeUrl).then(() => toast.success('Link copied'))}><Copy className="h-3.5 w-3.5" /> Copy Link</Button>
      </Card>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon={Package} tint="red" value={data.stats.totalItems} label="Total Items" />
        <KpiCard icon={Store} tint="green" value={data.stats.activeOnStorefront} label="Active on Storefront" />
        <KpiCard icon={MessageSquare} tint="orange" value={data.stats.pendingInquiries} label="Pending Inquiries" />
        <KpiCard icon={DollarSign} tint="blue" value={money(data.stats.revenue)} label="Revenue" />
      </div>

      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'items', label: `Items ${data.items.length}` },
        { id: 'inquiries', label: `Inquiries ${data.inquiries.length}` },
        { id: 'bookings', label: `Bookings ${data.bookings.length}` },
        { id: 'orders', label: `Orders ${data.orders.length}` },
      ]} />

      {tab === 'items' && (data.items.length === 0 ? (
        <Card><EmptyState icon={Package} title="No items on your storefront" description="Turn on “Storefront” for catalog items to list them here." action={<Link href="/dashboard/catalog" className="text-sm text-crimson-bright hover:underline">Open Catalog</Link>} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.items.map(item => (
            <Card key={item.id} className="overflow-hidden">
              <div className="relative aspect-[4/3] bg-ink-850">
                {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
                {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-gray-600"><LayoutGrid className="h-8 w-8" /></span>}
                <StatusPill status={item.status} className="absolute left-2 top-2 bg-black/60" tone={item.status === 'active' ? 'orange' : undefined} />
                <a href={`/catalog/${item.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${item.title}`} className="absolute right-2 top-2 rounded-lg bg-black/60 p-1.5 text-white"><ExternalLink className="h-3.5 w-3.5" /></a>
              </div>
              <div className="p-3">
                <div className="truncate text-sm font-semibold text-white">{item.title}</div>
                <div className="truncate text-xs text-muted">{item.category || '—'}</div>
                <div className="mt-1 text-sm font-bold text-crimson-bright">{formatServicePrice(item.price_type, item.price, item.price_max, data.currency)}</div>
              </div>
            </Card>
          ))}
        </div>
      ))}

      {tab === 'inquiries' && (data.inquiries.length === 0 ? (
        <Card><EmptyState icon={MessageSquare} title="No inquiries yet" description="Questions customers ask on your item pages appear here." /></Card>
      ) : (
        <div className="space-y-3">{data.inquiries.map(inquiry => <InquiryCard key={inquiry.id} inquiry={inquiry} onReplied={load} />)}</div>
      ))}

      {tab === 'bookings' && (data.bookings.length === 0 ? (
        <Card><EmptyState icon={CalendarCheck} title="No deposit bookings yet" description="When customers pay a deposit on an item page, the booking appears here." /></Card>
      ) : (
        <div className="space-y-3">
          {data.bookings.map(booking => (
            <Card key={booking.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-[200px] flex-1">
                <div className="text-sm font-semibold text-white">{booking.client_name} <span className="font-normal text-muted">· {booking.item_title}</span></div>
                <div className="text-xs text-muted">{[booking.client_email, booking.client_phone].filter(Boolean).join(' · ')}</div>
                <div className="mt-1 font-mono text-[11px] text-gray-500">{booking.stripe_payment_intent_id} · {timeAgo(booking.created_at)}</div>
              </div>
              <div className="text-right"><div className="text-sm font-bold text-green-400">{money(booking.deposit_amount)}</div><div className="text-[11px] text-muted">deposit paid</div></div>
              <Select value={booking.status} className="h-8 w-36 px-2 text-xs" aria-label="Booking status"
                onChange={event => void api(`/api/storefront/bookings/${booking.id}`, { method: 'PATCH', body: { status: event.target.value } })
                  .then(() => { toast.success('Booking updated'); void load(); }).catch(issue => toast.error(errorMessage(issue)))}>
                {['pending', 'confirmed', 'completed', 'cancelled'].map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
              </Select>
            </Card>
          ))}
        </div>
      ))}

      {tab === 'orders' && (data.orders.length === 0 ? (
        <Card><EmptyState icon={ShoppingBag} title="No orders yet" description="When customers purchase your catalog items, their orders appear here." /></Card>
      ) : (
        <Card className="divide-y divide-ink-700">
          {data.orders.map(order => (
            <Link key={order.id} href="/dashboard/orders" className="flex flex-wrap items-center gap-4 p-4 hover:bg-ink-750/50">
              <div className="min-w-[200px] flex-1">
                <div className="text-sm font-semibold text-white">{order.item_title}</div>
                <div className="text-xs text-muted">{order.buyer_name} · #{order.order_number} · {timeAgo(order.created_at)}</div>
              </div>
              <div className="text-sm font-bold text-crimson-bright">{money(order.purchase_price)}</div>
              <StatusPill status={order.payment_status} />
              <StatusPill status={order.status} dot />
            </Link>
          ))}
        </Card>
      ))}
    </div>
  );
}

function InquiryCard({ inquiry, onReplied }: { inquiry: Inquiry; onReplied: () => Promise<void> }) {
  const toast = useToast();
  const [reply, setReply] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      const { emailed } = await api<{ emailed: string[] }>(`/api/storefront/inquiries/${inquiry.id}`, { method: 'POST', body: { reply } });
      toast.success('Reply sent', emailed.length ? `Email sent to ${inquiry.client_email}` : undefined);
      await onReplied();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-white">{inquiry.client_name}</span>
            <StatusPill tone={inquiry.status === 'pending' ? 'orange' : 'green'}>{inquiry.status === 'pending' ? 'Pending' : 'Replied'}</StatusPill>
          </div>
          <div className="text-xs text-muted">{[inquiry.client_email, inquiry.client_phone].filter(Boolean).join(' · ')} · about <Link href={`/catalog/${inquiry.item_id}`} className="text-crimson-bright hover:underline">{inquiry.item_title}</Link></div>
        </div>
        <span className="text-xs text-gray-500">{timeAgo(inquiry.created_at)}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-850 p-3 text-sm text-gray-200">{inquiry.message}</p>
      {inquiry.reply ? (
        <div className="mt-3 rounded-lg border border-green-500/20 bg-green-500/5 p-3">
          <div className="label-caps mb-1">Your reply</div>
          <p className="whitespace-pre-wrap text-sm text-gray-200">{inquiry.reply}</p>
        </div>
      ) : open ? (
        <div className="mt-3 space-y-2">
          <Textarea value={reply} onChange={event => setReply(event.target.value)} rows={3} autoFocus placeholder={`Reply to ${inquiry.client_name}...`} aria-label="Reply" />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" loading={busy} disabled={reply.trim().length < 2} onClick={() => void send()}>Send Reply</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => setOpen(true)}><MessageSquare className="h-3.5 w-3.5" /> Reply</Button>
      )}
    </Card>
  );
}
