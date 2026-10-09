import { fail, ok } from '@/lib/api-server';
import { listPublicItems } from '@/lib/public-catalog';

// Marketplace data (APP_SPEC A4): storefront items from all businesses.
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const number = (name: string) => {
      const value = params.get(name);
      return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
    };
    const filters = {
      search: params.get('search')?.trim().slice(0, 80) || undefined,
      industry: params.get('industry') || undefined,
      category: params.get('category') || undefined,
      type: params.get('type') || undefined,
      min: number('min'), max: number('max'),
    };
    const items = await listPublicItems(filters);
    // Categories offered in the filter come from the unfiltered-by-category result.
    const categorySource = filters.category ? await listPublicItems({ ...filters, category: undefined }) : items;
    const categories = [...new Set(categorySource.map(item => item.category).filter(Boolean))].sort();
    return ok({
      items: items.map(item => ({
        id: item.id, item_type: item.item_type, title: item.title, description: item.description, category: item.category,
        price: item.price, price_max: item.price_max, price_type: item.price_type, is_featured: item.is_featured,
        image: item.images[0] ?? null, currency: item.currency, business_name: item.business_name, logo_url: item.logo_url,
        city: item.city || item.business_city,
      })),
      categories,
    });
  } catch (error) { return fail(error); }
}
