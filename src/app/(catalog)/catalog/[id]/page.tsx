import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ItemPageView } from '@/components/public/ItemPageView';
import { publicDisplayPrice, publicItem, recordView } from '@/lib/public-catalog';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await publicItem((await params).id);
  return { title: item ? `${item.title} — ${item.business_name}` : 'Item not found' };
}

export default async function ItemPage({ params }: Props) {
  const item = await publicItem((await params).id);
  if (!item) notFound();
  await recordView(item.id);
  return <Suspense><ItemPageView item={{ ...item, ...publicDisplayPrice(item) }} /></Suspense>;
}
