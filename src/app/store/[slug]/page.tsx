import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StorefrontView } from '@/components/public/StorefrontView';
import { appUrl } from '@/lib/email';
import { cleanBrand } from '@/lib/brand';
import { listPublicItems, publicBusinessBySlug, publicDisplayPrice } from '@/lib/public-catalog';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const business = await publicBusinessBySlug((await params).slug);
  return { title: business ? `${business.name} — Storefront` : 'Store not found' };
}

export default async function StorePage({ params }: Props) {
  const business = await publicBusinessBySlug((await params).slug);
  if (!business) notFound();
  const items = await listPublicItems({ businessId: business.id });
  const host = appUrl().replace(/^https?:\/\//, '');
  const brand = cleanBrand(business.brand);
  return (
    <StorefrontView business={business} brand={brand} displayUrl={`${host}/store/${business.slug}`}
      items={items.map(item => ({
        id: item.id, item_type: item.item_type, title: item.title, description: item.description, category: item.category,
        ...publicDisplayPrice(item), is_featured: item.is_featured,
        image: item.images[0] ?? null, features: item.features,
      }))} />
  );
}
