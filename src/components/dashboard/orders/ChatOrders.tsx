'use client';

import { useState } from 'react';
import {
  Ban, Check, CheckCircle2, ChevronDown, Clock, CreditCard, ExternalLink, FileText, History, MapPin,
  MessageCircle, Package, PackageCheck, Phone, RefreshCw, ShoppingBag, Star, Store, Truck, X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { Field, Textarea } from '@/components/ui/Field';
import { KpiCard } from '@/components/ui/KpiCard';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatPrice } from '@/lib/utils';
import { useDashboard } from '../DashboardContext';

// Orders the AI prepared in a Telegram chat (db/sales.sql). The owner checks
// the payment screenshot, then approves (stock is taken) or rejects.

type Line = {
  id: string; title: string; variant_label: string; quantity: number; unit_price: number; list_price: number | null; promo_name: string; line_total: number;
  /** 'bottle', or 'ml' / 'tola' / 'gram' for oils sold by measure (db/modules.sql): quantity is then the amount. */
  unit: string;
};
type Proof = { id: string; kind: 'image' | 'pdf'; url: string; created_at: string };
type OrderEvent = { id: string; kind: string; title: string; detail: string; actor: string; at: string };
export type SalesOrder = {
  id: string; order_number: string; channel: string; has_chat: boolean; status: string; customer_name: string; customer_phone: string;
  delivery_method: 'delivery' | 'pickup'; delivery_address: string; delivery_notes: string; payment_method: string;
  subtotal: number; delivery_fee: number; discount_pct: number; discount_amount: number; discount_reason: string;
  total: number; currency: string; review_note: string; created_at: string;
  /** Shop modules (db/modules.sql): gift wrapping and the branch a pickup order is collected from. */
  gift_wrap: boolean; gift_note: string; gift_wrap_fee: number; pickup_branch: string | null;
  items: Line[]; proofs: Proof[]; events: OrderEvent[];
  review: { rating: number; comment: string; answered_at: string } | null;
};
export type SalesRating = { average: number | null; count: number };
type Filter = 'all' | 'awaiting_payment' | 'pending_review' | 'approved' | 'out_for_delivery' | 'ready_for_pickup' | 'rejected' | 'fulfilled' | 'cancelled';
type Progress = 'out_for_delivery' | 'ready_for_pickup' | 'fulfilled';
type Review = { order: SalesOrder; approve: boolean };

const FILTERS: Filter[] = ['all', 'pending_review', 'awaiting_payment', 'approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled', 'rejected', 'cancelled'];
const TONES: Record<string, 'amber' | 'orange' | 'green' | 'red' | 'blue' | 'gray' | 'indigo' | 'purple'> = {
  awaiting_payment: 'amber', pending_review: 'orange', approved: 'green', out_for_delivery: 'indigo', ready_for_pickup: 'purple',
  rejected: 'red', fulfilled: 'blue', cancelled: 'gray',
};
// Sold orders: approved and everything on the way to the buyer.
const SOLD = ['approved', 'out_for_delivery', 'ready_for_pickup', 'fulfilled'];
const inProgress = (status: string) => status === 'out_for_delivery' || status === 'ready_for_pickup';
const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(5 - rating);
const ACTORS: Record<string, string> = { ai: 'AI', buyer: 'Buyer', owner_telegram: 'Owner on Telegram', dashboard: 'Dashboard' };
const statusLabel = (status: string) => (status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1).replaceAll('_', ' '));
const reviewable = (status: string) => status === 'awaiting_payment' || status === 'pending_review';
const when = (at: string) => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function ChatOrders({ orders, currency, rating, onChanged }: {
  orders: SalesOrder[]; currency: string; rating?: SalesRating; onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [review, setReview] = useState<Review | null>(null);
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState<SalesOrder | null>(null);
  const [busy, setBusy] = useState(false);
  // Approving, fulfilling and cancelling are for the owner and managers.
  const canManage = useDashboard().business?.role !== 'sales';

  const visible = filter === 'all' ? orders : orders.filter(order => order.status === filter);
  const toReview = orders.filter(order => reviewable(order.status)).length;
  const revenue = orders.filter(order => SOLD.includes(order.status)).reduce((sum, order) => sum + order.total, 0);

  async function submitReview() {
    if (!review) return;
    setBusy(true);
    try {
      const result = await api<{ status: string; notified: boolean; warning: string }>(
        `/api/sales-orders/${review.order.id}/review`, { method: 'POST', body: { approve: review.approve, note: note.trim() } },
      );
      if (result.warning) toast.error(`Order ${result.status}`, result.warning);
      else toast.success(`Order ${review.order.order_number} ${result.status}`, result.notified ? 'The buyer was told on Telegram' : undefined);
      setReview(null);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function move(order: SalesOrder, status: Progress | 'cancelled') {
    setBusy(true);
    try {
      const result = await api<{ status: string; notified: boolean; warning: string }>(
        `/api/sales-orders/${order.id}`, { method: 'PATCH', body: { status } },
      );
      const done = `Order ${order.order_number} ${statusLabel(status).toLowerCase()}`;
      if (result.warning) toast.error(done, result.warning);
      else toast.success(done, result.notified ? 'The buyer was told on Telegram' : undefined);
      setCancelling(null);
      await onChanged();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard icon={Package} tint="red" value={orders.length} label="Chat Orders" />
        <KpiCard icon={Clock} tint="orange" value={toReview} label="To Review" />
        <KpiCard icon={CheckCircle2} tint="green" value={orders.filter(order => order.status === 'approved').length} label="Approved" />
        <KpiCard icon={CreditCard} tint="blue" value={formatPrice(revenue, currency)} label="Revenue" hint="Approved to delivered" />
        <KpiCard icon={Star} tint="amber" value={rating?.average != null ? `${rating.average.toFixed(1)} ★` : '—'} label="Average rating"
          hint={rating?.count ? `${rating.count} rating${rating.count > 1 ? 's' : ''} · last 90 days` : 'No ratings in the last 90 days'} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(status => (
          <button key={status} onClick={() => setFilter(status)}
            className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
              filter === status ? 'border-crimson/50 bg-crimson/15 text-white' : 'border-ink-700 bg-ink-800 text-gray-400 hover:text-white')}>
            {statusLabel(status)} ({status === 'all' ? orders.length : orders.filter(order => order.status === status).length})
          </button>
        ))}
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => void onChanged()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
      </div>

      {visible.length === 0 ? (
        <Card><EmptyState icon={MessageCircle} title={orders.length ? 'No orders with this status' : 'No chat orders yet'}
          description={orders.length ? 'Pick another filter above.' : 'When a buyer confirms an order with your AI on Telegram, it appears here for you to check and approve.'} /></Card>
      ) : visible.map(order => (
        <SalesOrderCard key={order.id} order={order} busy={busy} canManage={canManage}
          onReview={approve => { setNote(''); setReview({ order, approve }); }}
          onProgress={status => void move(order, status)} onCancel={() => setCancelling(order)} />
      ))}

      {review && (
        <Modal open onClose={() => setReview(null)} size="sm"
          title={`${review.approve ? 'Approve' : 'Reject'} order ${review.order.order_number}?`}
          subtitle={review.approve
            ? `Stock is taken now${review.order.has_chat ? ' and the buyer is told on Telegram' : ''}.`
            : `The order is turned down${review.order.has_chat ? ' and the buyer is told on Telegram' : ''}.`}
          footer={<>
            <Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button>
            <Button variant={review.approve ? 'primary' : 'danger'} loading={busy} onClick={() => void submitReview()}>
              {review.approve ? <><Check className="h-4 w-4" /> Approve</> : <><X className="h-4 w-4" /> Reject</>}
            </Button>
          </>}>
          <Field label="Note (optional)" hint={review.approve ? 'Only your team sees this.' : 'Why it was rejected — only your team sees this.'}>
            <Textarea value={note} onChange={event => setNote(event.target.value)} maxLength={500}
              placeholder={review.approve ? 'e.g. Telebirr payment received' : 'e.g. Screenshot does not match the total'} />
          </Field>
        </Modal>
      )}
      <Modal open={Boolean(cancelling)} onClose={() => setCancelling(null)} size="sm" title={`Cancel order ${cancelling?.order_number ?? ''}?`}
        subtitle="The buyer is not messaged automatically."
        footer={<><Button variant="ghost" onClick={() => setCancelling(null)}>Keep order</Button><Button variant="danger" loading={busy} onClick={() => cancelling && void move(cancelling, 'cancelled')}>Cancel order</Button></>}>
        <p className="text-sm text-gray-400">
          {cancelling?.status === 'approved' ? 'Stock already taken for this order is not put back; adjust it in Catalog if the items return.' : 'No stock has been taken for this order yet.'}
        </p>
      </Modal>
    </div>
  );
}

function SalesOrderCard({ order, busy, canManage, onReview, onProgress, onCancel }: {
  order: SalesOrder; busy: boolean; canManage: boolean; onReview: (approve: boolean) => void; onProgress: (status: Progress) => void; onCancel: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Proof | null>(null);
  const money = (amount: number) => formatPrice(amount, order.currency);
  const pickup = order.delivery_method === 'pickup';
  // A line sold by measure (30 ml) is one item.
  const itemCount = order.items.reduce((sum, line) => sum + (line.unit && line.unit !== 'bottle' ? 1 : line.quantity), 0);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-white">{order.order_number}</span>
            <StatusPill tone={TONES[order.status]} status={order.status} dot />
            <StatusPill tone="blue">{order.channel === 'telegram' ? '✈ Telegram' : order.channel}</StatusPill>
          </div>
          <div className="mt-1 text-xs text-muted">{new Date(order.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-crimson-bright">{money(order.total)}</div>
          <div className="text-xs text-muted">{itemCount} item{itemCount === 1 ? '' : 's'}</div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-lg bg-ink-850 p-3">
          <div className="text-[10px] uppercase tracking-wide text-gray-500">Customer</div>
          <div className="mt-0.5 text-sm text-gray-100">{order.customer_name || '—'}</div>
          {order.customer_phone && <a href={`tel:${order.customer_phone}`} className="inline-flex items-center gap-1 text-xs text-crimson-bright hover:underline"><Phone className="h-3 w-3" />{order.customer_phone}</a>}
        </div>
        <div className="rounded-lg bg-ink-850 p-3">
          <div className="text-[10px] uppercase tracking-wide text-gray-500">{pickup ? 'Pickup' : 'Delivery'}</div>
          <div className="mt-0.5 flex items-start gap-1 text-sm text-gray-100">
            {pickup ? <Store className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            <span>{pickup ? (order.pickup_branch ? `Picks up at ${order.pickup_branch}` : 'Picks up at the shop') : order.delivery_address || 'No address given'}</span>
          </div>
          {order.delivery_notes && <div className="mt-0.5 text-xs text-gray-400">{order.delivery_notes}</div>}
        </div>
        <div className="rounded-lg bg-ink-850 p-3">
          <div className="text-[10px] uppercase tracking-wide text-gray-500">Payment</div>
          <div className="mt-0.5 text-sm text-gray-100">{order.payment_method || '—'}</div>
          <div className="text-xs text-gray-400">{order.proofs.length ? `${order.proofs.length} screenshot${order.proofs.length > 1 ? 's' : ''}` : 'No screenshot yet'}</div>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-ink-700">
        <ul className="divide-y divide-ink-700/60 text-sm">
          {order.items.map(line => (
            <li key={line.id} className="flex items-center justify-between gap-3 px-3 py-2">
              {line.unit && line.unit !== 'bottle' ? (
                <span className="text-gray-200">
                  {line.title}{line.variant_label && <span className="text-gray-400"> · {line.variant_label}</span>}
                  <span className="block text-xs text-gray-500">{line.quantity} {line.unit} × {money(line.unit_price)}</span>
                </span>
              ) : (
                <span className="text-gray-200"><span className="text-gray-500">{line.quantity} ×</span> {line.title}{line.variant_label && <span className="text-gray-400"> · {line.variant_label}</span>}</span>
              )}
              <span className="text-right">
                <span className="block whitespace-nowrap text-gray-100">
                  {line.list_price != null && line.list_price > line.unit_price && (
                    <span className="mr-1.5 text-xs text-gray-500 line-through">{money(line.list_price * line.quantity)}</span>
                  )}
                  {money(line.line_total)}
                </span>
                {line.promo_name && <span className="block text-[11px] text-amber-400">{line.promo_name}</span>}
              </span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-ink-700 px-3 py-2 text-sm">
          <div className="flex justify-between text-gray-400"><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between gap-3 text-amber-400">
              <dt>Discount {order.discount_pct}%{order.discount_reason && <span className="text-xs text-gray-500"> · {order.discount_reason}</span>}</dt>
              <dd className="whitespace-nowrap">−{money(order.discount_amount)}</dd>
            </div>
          )}
          {order.gift_wrap && (
            <div className="flex justify-between gap-3 text-gray-400">
              <dt>🎁 Gift wrap{order.gift_note && <span className="block text-xs text-gray-500">Card: “{order.gift_note}”</span>}</dt>
              <dd className="whitespace-nowrap">{order.gift_wrap_fee ? money(order.gift_wrap_fee) : 'Free'}</dd>
            </div>
          )}
          <div className="flex justify-between text-gray-400"><dt>Delivery</dt><dd>{order.delivery_fee ? money(order.delivery_fee) : 'Free'}</dd></div>
          <div className="flex justify-between font-semibold text-white"><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
      </div>

      {order.proofs.length > 0 && (
        <div className="mt-4">
          <div className="label-caps mb-2">Payment screenshots</div>
          <div className="flex flex-wrap gap-2">
            {order.proofs.map(proof => proof.kind === 'pdf' ? (
              <a key={proof.id} href={proof.url} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-ink-700 bg-ink-850 text-xs text-gray-400 hover:border-crimson/40">
                <FileText className="h-6 w-6" /> PDF
              </a>
            ) : (
              <button key={proof.id} type="button" onClick={() => setViewing(proof)} aria-label={`Open screenshot from ${when(proof.created_at)}`}
                className="h-20 w-20 overflow-hidden rounded-lg border border-ink-700 bg-ink-850 hover:border-crimson/40">
                {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-gated file */}
                <img src={proof.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-gray-500">Screenshots can be edited — check the payment arrived in your account before approving.</p>
        </div>
      )}

      {order.review && (
        <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-sm">
          <span className="label-caps mr-2">Buyer rating</span>
          <span className="text-amber-400" aria-label={`${order.review.rating} out of 5 stars`}>{stars(order.review.rating)}</span>
          {order.review.comment && <span className="ml-2 text-gray-300">“{order.review.comment}”</span>}
        </div>
      )}

      {order.review_note && (
        <div className="mt-4 rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm">
          <span className="label-caps mr-2">Review note</span><span className="text-gray-300">{order.review_note}</span>
        </div>
      )}

      <div className="mt-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
        <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium text-blue-400">
          <History className="h-4 w-4" /> Order history
          <span className="rounded-full bg-blue-500/20 px-2 text-xs">{order.events.length}</span>
          <ChevronDown className={cn('ml-auto h-4 w-4 transition', open && 'rotate-180')} />
        </button>
        {open && (
          <ol className="space-y-3 border-t border-blue-500/20 p-4">
            {order.events.length === 0 && <li className="text-sm text-muted">No history yet.</li>}
            {order.events.map(event => (
              <li key={event.id} className="flex items-start gap-3">
                <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                  event.kind === 'approved' || event.kind === 'fulfilled' || inProgress(event.kind) ? 'bg-green-500/20 text-green-400'
                    : event.kind === 'rejected' || event.kind === 'cancelled' ? 'bg-crimson/20 text-crimson-bright' : 'bg-blue-500/20 text-blue-400')}>
                  {event.kind === 'fulfilled' || inProgress(event.kind) ? <Truck className="h-4 w-4" /> : event.kind === 'approved' ? <CheckCircle2 className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-white">{event.title}</div>
                  {event.detail && <div className="text-xs text-gray-400">{event.detail}</div>}
                  <div className="mt-0.5 text-[11px] text-gray-500">{when(event.at)}{event.actor && ` · ${ACTORS[event.actor] ?? event.actor}`}</div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {canManage && (reviewable(order.status) || order.status === 'approved' || inProgress(order.status)) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-700 pt-3">
          {reviewable(order.status) && <>
            <Button size="sm" disabled={busy} onClick={() => onReview(true)}><Check className="h-3.5 w-3.5" /> Approve</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => onReview(false)}><X className="h-3.5 w-3.5" /> Reject</Button>
          </>}
          {order.status === 'approved' && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => onProgress(pickup ? 'ready_for_pickup' : 'out_for_delivery')}>
              {pickup ? <><Store className="h-3.5 w-3.5" /> Ready for pickup</> : <><Truck className="h-3.5 w-3.5" /> Out for delivery</>}
            </Button>
          )}
          {(order.status === 'approved' || inProgress(order.status)) && (
            <Button size="sm" variant="blue" disabled={busy} onClick={() => onProgress('fulfilled')}>
              <PackageCheck className="h-3.5 w-3.5" /> {pickup ? 'Picked up' : 'Delivered'}
            </Button>
          )}
          {!inProgress(order.status) && <Button size="sm" variant="ghost" className="ml-auto" disabled={busy} onClick={onCancel}><Ban className="h-3.5 w-3.5" /> Cancel</Button>}
        </div>
      )}

      {viewing && (
        <Modal open onClose={() => setViewing(null)} size="xl" title={`Payment screenshot · ${order.order_number}`} subtitle={`Received ${when(viewing.created_at)}`}
          footer={<a href={viewing.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-crimson-bright hover:underline"><ExternalLink className="h-4 w-4" /> Open in new tab</a>}>
          {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-gated file */}
          <img src={viewing.url} alt={`Payment screenshot for ${order.order_number}`} className="mx-auto max-h-[70vh] w-auto rounded-lg" />
        </Modal>
      )}
    </Card>
  );
}
