'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgePercent } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/utils';

// Item detail › Promotions running now that cover this item (db/sales_rules.sql),
// with the price each size sells at — the same price the AI quotes on Telegram.

type SizePrice = { id: string; label: string; price: number; list_price: number; promo_name: string };
type ItemPromotion = { id: string; name: string; percent: number; min_quantity: number; ends_at: string | null; prices: SizePrice[] };

export function PromotionsCard({ itemId, currency, canEdit }: { itemId: string; currency: string; canEdit: boolean }) {
  const [promotions, setPromotions] = useState<ItemPromotion[]>([]);

  useEffect(() => {
    void api<{ promotions: ItemPromotion[] }>(`/api/catalog/${itemId}/promotions`)
      .then(data => setPromotions(data.promotions))
      .catch(() => setPromotions([]));
  }, [itemId]);

  if (!promotions.length) return null;
  return (
    <Card className="pb-5">
      <CardHeader icon={BadgePercent} tint="amber" title="Promotions running now"
        subtitle="Your AI quotes these prices on Telegram. When several apply, the biggest wins."
        action={canEdit ? <Link href="/dashboard/promotions" className="text-xs text-crimson-bright hover:underline">Manage</Link> : undefined} />
      <ul className="mt-4 space-y-3 px-5">
        {promotions.map(promo => (
          <li key={promo.id} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-medium text-white">{promo.name}</span>
              <span className="text-sm font-semibold text-amber-400">{promo.percent}% off</span>
              <span className="text-xs text-muted">
                {promo.min_quantity > 1 ? `when buying ${promo.min_quantity} or more` : 'any quantity'}
                {promo.ends_at && ` · until ${new Date(promo.ends_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
              </span>
            </div>
            {promo.prices.length > 0 && (
              <ul className="mt-2 divide-y divide-ink-700/60 text-sm">
                {promo.prices.map(size => (
                  <li key={size.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span className="text-gray-300">{size.label}</span>
                    <span className="whitespace-nowrap">
                      {size.price < size.list_price && <span className="mr-1.5 text-xs text-gray-500 line-through">{formatPrice(size.list_price, currency)}</span>}
                      <span className="font-medium text-white">{formatPrice(size.price, currency)}</span>
                      {size.promo_name && size.promo_name !== promo.name && <span className="ml-1.5 text-[11px] text-muted">({size.promo_name} is bigger)</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
